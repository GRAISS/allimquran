(function (root) {
  "use strict";
  const API = "/api/method/allimquran.tafsir_api.";
  const fail = code => Object.assign(new Error(code), {code});
  class SearchClient {
    constructor(fetcher) { this.fetcher = fetcher; this.sequence = 0; this.controller = null; }
    cancel() { this.sequence++; this.controller?.abort(); }
    async request(method, options) {
      const response = await this.fetcher(API + method, {credentials: "same-origin", cache: "no-store", ...options});
      let data;
      try { data = await response.json(); } catch (_) { throw fail("network_error"); }
      data = data.message || data;
      if (!response.ok || data.error) throw fail(data.error?.code || "network_error");
      return data;
    }
    async search(query, language) {
      this.cancel();
      const sequence = this.sequence;
      const controller = this.controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 65000);
      try {
        const context = await this.request("context", {signal: controller.signal});
        if (!context.enabled) throw fail("not_configured");
        if (!context.authenticated || !context.csrf_token) throw fail("session_required");
        const data = await this.request("search", {method: "POST", signal: controller.signal,
          headers: {"Content-Type": "application/json", "X-Frappe-CSRF-Token": context.csrf_token},
          body: JSON.stringify({query, language})});
        const current = await this.request("context", {signal: controller.signal});
        if (!current.authenticated || current.csrf_token !== context.csrf_token) throw fail("session_required");
        if (!Array.isArray(data.results) || !["ok", "no_evidence", "unverified_answer"].includes(data.status)) throw fail("invalid_answer");
        return sequence === this.sequence ? data : null;
      } catch (error) {
        if (sequence !== this.sequence) return null;
        throw error.code ? error : fail("network_error");
      } finally { clearTimeout(timer); }
    }
  }
  const copy = {
    ru: {
      title: "Найти аяты по смыслу", lead: "Опишите по-русски, что ищете. Поиск охватывает весь «Адва аль-Баян» и продолжение ‘Атыйи Салима.",
      label: "Что вы хотите найти?", placeholder: "Например: где говорится, что поминание Аллаха успокаивает сердце?",
      submit: "Найти в тафсире", searching: "Ищем в книге и проверяем цитаты…", ready: "Готово к поиску по всей книге.",
      privacy: "Запрос и найденные фрагменты передаются OpenAI. Пояснение ИИ — пересказ; арабская цитата показана отдельно.",
      login: "Войти", session_required: "Войдите в ALLIM, чтобы пользоваться ИИ-поиском.", csrf_invalid: "Обновите страницу и повторите запрос.",
      not_configured: "ИИ-поиск ещё не включён. Арабский оригинал ниже доступен для чтения.", network_error: "Не удалось завершить поиск. Попробуйте ещё раз.",
      provider_unavailable: "Сервис ИИ временно недоступен. Попробуйте позже.", provider_busy: "Сервис ИИ занят. Попробуйте чуть позже.",
      rate_limited: "Лимит запросов достигнут. Попробуйте позже.", search_busy: "Предыдущий запрос ещё обрабатывается. Попробуйте чуть позже.",
      invalid_query: "Введите от 3 до 800 символов.", invalid_answer: "Не удалось проверить ответ по источнику. Уточните запрос.", incomplete_answer: "Ответ не завершён. Уточните запрос и попробуйте снова.",
      source_unavailable: "Текст источника временно недоступен.", no_answer: "Ответ не получен. Попробуйте уточнить запрос.",
      no_evidence: "По этому запросу не найдено достаточно подтверждений. Попробуйте другие слова; это не означает, что темы нет в книге.",
      unverified_answer: "Найденный ответ не прошёл проверку цитат и ссылок. Попробуйте уточнить запрос.",
      found: "Найденные аяты", explanation: "Пояснение ИИ по фрагменту", quote: "Цитата из «Адва аль-Баян»", source: "Источник",
      appendix: "Приложение к изданию · авторство указано в тексте", original: "Мухаммад аль-Амин аш-Шанкити", completion: "‘Атыйя Мухаммад Салим · продолжение", volume: "Том", page: "страница",
      fullPage: "Читать страницу здесь", pageLoading: "Загружаем страницу…", pageError: "Страница не загрузилась. Нажмите, чтобы повторить.",
      openVerse: "Открыть аят", caution: "Сверяйте пересказ с цитатой и контекстом страницы. Это помощь в изучении, не фетва.",
      examples: ["Где говорится о спокойствии сердца при поминании Аллаха?", "Какие аяты связывают терпение и молитву?"]
    },
    en: {
      title: "Find verses by meaning", lead: "Describe what you are looking for. Search covers Adwa al-Bayan and Atiyyah Salim’s continuation.",
      label: "What are you looking for?", placeholder: "For example: verses about hearts finding peace through remembrance of Allah",
      submit: "Search the tafsir", searching: "Searching the book and checking quotations…", ready: "Ready to search the whole book.",
      privacy: "Your query and retrieved passages are sent to OpenAI. The AI explanation is a paraphrase; the Arabic quotation is separate.",
      login: "Sign in", session_required: "Sign in to ALLIM to use AI search.", csrf_invalid: "Refresh this page and try again.",
      not_configured: "AI search is not enabled yet. The Arabic original below remains available.", network_error: "Search could not finish. Please try again.",
      provider_unavailable: "The AI service is temporarily unavailable.", provider_busy: "The AI service is busy. Please try later.",
      rate_limited: "The request limit has been reached. Please try later.", search_busy: "Your previous request is still running. Please try shortly.",
      invalid_query: "Enter 3 to 800 characters.", invalid_answer: "The answer could not be verified against the source. Refine your query.", incomplete_answer: "The answer was incomplete. Refine your query and retry.",
      source_unavailable: "The source text is temporarily unavailable.", no_answer: "No answer was returned. Try refining your query.",
      no_evidence: "Not enough supporting evidence was found. Try different words; this does not mean the topic is absent from the book.",
      unverified_answer: "The answer did not pass quotation and reference checks. Try refining your query.",
      found: "Matching verses", explanation: "AI explanation of the passage", quote: "Quotation from Adwa al-Bayan", source: "Source",
      appendix: "Edition appendix · see authorship in the text", original: "Muhammad al-Amin al-Shinqiti", completion: "Atiyyah Muhammad Salim · continuation", volume: "Volume", page: "page",
      fullPage: "Read the page here", pageLoading: "Loading page…", pageError: "Page could not load. Press to retry.", openVerse: "Open verse",
      caution: "Check the paraphrase against the quotation and page context. This is a study aid, not a fatwa.",
      examples: ["Where does remembrance of Allah bring peace to the heart?", "Which verses connect patience and prayer?"]
    },
    ar: {
      title: "ابحث عن الآيات بالمعنى", lead: "صِف ما تبحث عنه. يشمل البحث أضواء البيان وتتمة عطية سالم.",
      label: "عمّ تبحث؟", placeholder: "مثال: الآيات التي تتحدث عن اطمئنان القلب بذكر الله",
      submit: "ابحث في التفسير", searching: "نبحث في الكتاب ونتحقق من الاقتباسات…", ready: "البحث جاهز في الكتاب كله.",
      privacy: "يُرسل سؤالك والمقاطع المسترجعة إلى OpenAI. شرح الذكاء الاصطناعي تلخيصٌ منفصل عن النص العربي المقتبس.",
      login: "تسجيل الدخول", session_required: "سجّل الدخول إلى ALLIM لاستخدام البحث بالذكاء الاصطناعي.", csrf_invalid: "حدّث الصفحة وأعد المحاولة.",
      not_configured: "لم يُفعّل البحث بالذكاء الاصطناعي بعد. يمكنك قراءة النص الأصلي أدناه.", network_error: "تعذّر إكمال البحث. أعد المحاولة.",
      provider_unavailable: "خدمة الذكاء الاصطناعي غير متاحة مؤقتًا.", provider_busy: "الخدمة مشغولة. حاول لاحقًا.",
      rate_limited: "بلغت حد الطلبات. حاول لاحقًا.", search_busy: "لا يزال الطلب السابق قيد المعالجة. حاول بعد قليل.",
      invalid_query: "أدخل من 3 إلى 800 حرف.", invalid_answer: "تعذّر التحقق من الإجابة وفق المصدر. حاول توضيح السؤال.", incomplete_answer: "لم تكتمل الإجابة. وضّح السؤال وأعد المحاولة.",
      source_unavailable: "نص المصدر غير متاح مؤقتًا.", no_answer: "لم ترد إجابة. حاول توضيح السؤال.",
      no_evidence: "لم نعثر على شواهد كافية لهذا السؤال. جرّب صياغة أخرى؛ فهذا لا يعني غياب الموضوع عن الكتاب.",
      unverified_answer: "لم تجتز الإجابة فحص الاقتباسات والمراجع. حاول توضيح السؤال.",
      found: "الآيات المطابقة", explanation: "شرح الذكاء الاصطناعي للمقطع", quote: "اقتباس من أضواء البيان", source: "المصدر",
      appendix: "ملحق الطبعة · تُراجع نسبة الكلام في النص", original: "محمد الأمين الشنقيطي", completion: "عطية محمد سالم · تتمة الكتاب", volume: "الجزء", page: "الصفحة",
      fullPage: "اقرأ الصفحة هنا", pageLoading: "جارٍ تحميل الصفحة…", pageError: "تعذّر تحميل الصفحة. اضغط للمحاولة مجددًا.", openVerse: "افتح الآية",
      caution: "راجع الشرح مع الاقتباس وسياق الصفحة. هذه أداة للدراسة وليست فتوى.",
      examples: ["أين ذكر اطمئنان القلب بذكر الله؟", "ما الآيات التي تجمع بين الصبر والصلاة؟"]
    }
  };
  const controllers = new WeakMap();
  function mount(options) {
    const host = options.element;
    if (!host) return;
    if (controllers.has(host)) { controllers.get(host).refresh(options); return; }
    const doc = host.ownerDocument;
    const client = new SearchClient(root.fetch.bind(root));
    let language = options.language, busy = false, statusKey = "ready", availabilityKey = "ready", currentOptions = options, generation = 0;
    const text = key => (copy[language] || copy.ru)[key] || copy.ru.network_error;
    const make = (tag, className, value) => { const el = doc.createElement(tag); if (className) el.className = className; if (value) el.textContent = value; return el; };
    const title = make("h3"), lead = make("p"), form = make("form"), label = make("label"), input = make("textarea"), examples = make("div", "tafsir-search-examples");
    const submit = make("button"), privacy = make("p", "tafsir-search-note"), status = make("p", "tafsir-search-status"), login = make("a"), results = make("div", "tafsir-search-results");
    title.id = "tafsir-search-title"; host.setAttribute("aria-labelledby", title.id);
    input.id = "tafsir-search-query"; input.rows = 3; input.maxLength = 800; input.minLength = 3; input.required = true;
    label.htmlFor = input.id; submit.type = "submit"; status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    privacy.id = "tafsir-search-privacy"; input.setAttribute("aria-describedby", privacy.id);
    login.href = "/login?redirect-to=" + encodeURIComponent("/learn?view=tafsir"); login.hidden = true;
    form.append(label, input, examples, submit); host.append(title, lead, form, privacy, status, login, results);
    function refresh(next) {
      currentOptions = next;
      if (language !== next.language) { language = next.language; reset(); }
      title.textContent = text("title"); lead.textContent = text("lead"); label.textContent = text("label"); input.placeholder = text("placeholder");
      submit.textContent = text("submit"); privacy.textContent = text("privacy"); login.textContent = text("login"); status.textContent = text(statusKey);
      examples.replaceChildren();
      text("examples").forEach(example => { const button = make("button", "", example); button.type = "button"; button.addEventListener("click", () => { reset(); input.value = example; input.focus(); }); examples.append(button); });
    }
    function reset() { generation++; client.cancel(); busy = false; submit.disabled = false; results.replaceChildren(); host.setAttribute("aria-busy", "false"); setStatus(availabilityKey); }
    function setStatus(key) { statusKey = key; status.textContent = text(key); login.hidden = key !== "session_required"; }
    async function showPage(row, button, target) {
      button.disabled = true; button.textContent = text("pageLoading");
      const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await root.fetch("/assets/allimquran/data/adwa-bayan/" + row.source.surah + ".json?v=2026-08-10", {signal: controller.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        const page = data.entries?.flatMap(e => e.pages).find(p => p.part === row.source.part && p.page === row.source.page);
        if (data.book !== 308 || data.surah !== row.source.surah || !page) throw new Error();
        target.textContent = page.text; target.hidden = false; button.hidden = true;
      } catch (_) { button.textContent = text("pageError"); button.disabled = false; }
      finally { clearTimeout(timer); }
    }
    function showResults(data) {
      results.replaceChildren();
      if (data.status !== "ok") { setStatus(data.status); return; }
      setStatus("found");
      data.results.forEach(row => {
        const s = row.source;
        if (!/^\d{1,3}:\d{1,3}$/.test(row.verse_ref) || !s || s.book !== 308 || !Number.isInteger(s.surah) || s.surah < 1 || s.surah > 114) return;
        const card = make("article", "tafsir-search-result"), heading = make("h4", "", row.verse_ref), verse = make("p", "tafsir-search-arabic", row.verse_ar);
        const quote = make("blockquote", "tafsir-search-arabic", row.quote_ar), explanation = make("p", "", row.explanation);
        verse.lang = quote.lang = "ar"; verse.dir = quote.dir = "rtl";
        const reference = make("p", "tafsir-search-note", text(s.author) + " · " + text("volume") + " " + s.part + " · " + text("page") + " " + s.page);
        const actions = make("div", "tafsir-search-actions"), open = make("button", "", text("openVerse")), pageButton = make("button", "", text("fullPage")), source = make("a", "", text("source"));
        open.type = pageButton.type = "button";
        open.addEventListener("click", () => currentOptions.openVerse(row.verse_ref));
        source.href = "https://quranpedia.net/surah/1/" + s.surah + "/book/308"; source.target = "_blank"; source.rel = "noopener noreferrer";
        const full = make("div", "tafsir-search-fullpage"); full.lang = "ar"; full.dir = "rtl"; full.hidden = true; full.tabIndex = 0;
        pageButton.addEventListener("click", () => showPage(row, pageButton, full));
        actions.append(open, pageButton, source);
        card.append(heading, verse, make("strong", "", text("explanation")), explanation, make("strong", "", text("quote")), quote, reference, actions, full);
        results.append(card);
      });
      results.append(make("p", "tafsir-search-note", text("caution")));
    }
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy) return;
      const query = input.value.trim(); if (query.length < 3 || query.length > 800) { setStatus("invalid_query"); return; }
      const run = ++generation; busy = true; submit.disabled = true; results.replaceChildren(); setStatus("searching"); host.setAttribute("aria-busy", "true");
      try { const data = await client.search(query, language); if (data && run === generation) showResults(data); }
      catch (error) { if (run === generation) setStatus(error.code || "network_error"); }
      finally { if (run === generation) { busy = false; submit.disabled = false; host.setAttribute("aria-busy", "false"); } }
    });
    input.addEventListener("input", reset);
    if (root.AllimStorage?.subscribe) root.AllimStorage.subscribe((_, reason) => { if (reason === "owner") { reset(); input.value = ""; } });
    controllers.set(host, {refresh}); refresh(options);
    client.request("context", {}).then(context => { availabilityKey = !context.enabled ? "not_configured" : !context.authenticated ? "session_required" : "ready"; if (!busy && generation === 0) setStatus(availabilityKey); }).catch(() => { if (!busy && generation === 0) setStatus("network_error"); });
  }
  root.AllimTafsirSearch = {mount, SearchClient};
  if (typeof module !== "undefined" && module.exports) module.exports = {SearchClient};
}(typeof window !== "undefined" ? window : globalThis));
