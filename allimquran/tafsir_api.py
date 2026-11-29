"""Authenticated, bounded access to the Adwa al-Bayan search service."""

import hashlib
import json
import os
import secrets
import time

import frappe

from allimquran.tafsir_search import OpenAI, SearchError, run_search


def private_headers():
	frappe.local.response_headers.update({"Cache-Control": "private, no-store", "Vary": "Cookie"})
	frappe.flags.disable_traceback = True


def configuration():
	key = os.environ.get("ALLIM_TAFSIR_OPENAI_API_KEY") or frappe.conf.get("allim_tafsir_openai_api_key")
	enabled = frappe.conf.get("allim_tafsir_ai_enabled") in (True, 1)
	return enabled and isinstance(key, str) and bool(key.strip()), key


def authenticated():
	user = frappe.session.user
	return user != "Guest" and bool(frappe.db.get_value("User", user, "enabled"))


def failure(error):
	frappe.local.response["http_status_code"] = error.status
	return {"error": {"code": error.code}}


@frappe.whitelist(allow_guest=True, methods=["GET"])
def context():
	private_headers()
	enabled, _ = configuration()
	logged_in = authenticated()
	result = {"enabled": bool(enabled), "authenticated": logged_in, "provider": "OpenAI"}
	if logged_in:
		from frappe.sessions import get_csrf_token

		result["csrf_token"] = get_csrf_token()
	return result


def consume_limit(key, limit, ttl):
	cache = frappe.cache
	count = cache.incr(key)
	if count == 1:
		cache.expire(key, ttl)
	if count > limit:
		raise SearchError("rate_limited", 429)


def daily_limit(name, default):
	try:
		value = int(frappe.conf.get(name, default))
		return max(1, min(1000, value))
	except (TypeError, ValueError):
		return default


@frappe.whitelist(allow_guest=True, methods=["POST"])
def search():
	private_headers()
	lock = None
	try:
		if not authenticated():
			raise SearchError("session_required", 401)
		expected = frappe.session.data.get("csrf_token")
		provided = frappe.get_request_header("X-Frappe-CSRF-Token") or ""
		if not isinstance(expected, str) or not expected or not secrets.compare_digest(expected, provided):
			raise SearchError("csrf_invalid", 403)
		if frappe.request.content_length and frappe.request.content_length > 4096:
			raise SearchError("invalid_query", 400)
		try:
			body = frappe.request.get_data(cache=True)
			if len(body) > 4096:
				raise ValueError()
			params = json.loads(body)
		except (ValueError, TypeError):
			raise SearchError("invalid_query", 400) from None
		if not isinstance(params, dict) or set(params) != {"query", "language"}:
			raise SearchError("invalid_query", 400)
		query, language = params["query"], params["language"]
		if (
			not isinstance(query, str)
			or not 3 <= len(query.strip()) <= 800
			or language not in ("ru", "en", "ar")
		):
			raise SearchError("invalid_query", 400)
		enabled, key = configuration()
		if not enabled:
			raise SearchError("not_configured", 503)
		user_key = hashlib.sha256(frappe.session.user.encode()).hexdigest()
		prefix = "allim-tafsir:" + hashlib.sha256(frappe.local.site.encode()).hexdigest()[:16]
		lock = frappe.cache.lock(prefix + ":active:" + user_key, timeout=120)
		if not lock.acquire(blocking=False):
			lock = None
			raise SearchError("search_busy", 429)
		minute, day = int(time.time()) // 60, int(time.time()) // 86400
		consume_limit(f"{prefix}:minute:{user_key}:{minute}", 3, 120)
		consume_limit(
			f"{prefix}:user:{user_key}:{day}", daily_limit("allim_tafsir_ai_user_daily_limit", 10), 172800
		)
		consume_limit(f"{prefix}:site:{day}", daily_limit("allim_tafsir_ai_site_daily_limit", 50), 172800)
		provider = OpenAI(key, frappe.conf.get("allim_tafsir_openai_model") or "gpt-6.2-sol")
		return run_search(query.strip(), language, provider)
	except SearchError as error:
		return failure(error)
	finally:
		if lock:
			lock.release()
