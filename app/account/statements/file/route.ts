import { getApiAuth } from "@/lib/api/session";

/** Валюта документа за замовчуванням: гривня — так друкував старий сайт */
const DEFAULT_CURRENCY = "3";

/** Дозволені валюти з випадайки документа: USD, EUR, UAH, PLN */
const CURRENCIES = new Set(["1", "2", "3", "13"]);

/**
 * Друкована форма приходить з Django готовим HTML, який підключає стилі
 * (`/static/...`) та скрипти відносними адресами. З нашого домену вони
 * не знаходились, тому накладна виглядала як «голий» текст.
 *
 * Тут ми:
 *  - додаємо <base> на домен бекенду — стилі друку підтягуються звідти;
 *  - прибираємо скрипти бекенду (jQuery, colorbox-код): документ показується
 *    на нашому домені, чужому коду там робити нічого. Потрібну поведінку —
 *    вибір валюти й кнопку «Друк» — дописуємо власним скриптом;
 *  - переписуємо кілька російських підписів, що лишились у шаблоні.
 */
const LABELS: [RegExp, string][] = [
  [/(<input[^>]*value=")Печать(")/gi, "$1Друк$2"],
  [/Курс текущий\s*:/g, "Поточний курс:"],
  [/<b>Всего<\/b>/g, "<b>Усього</b>"],
  [/<b>Вього найменувань<\/b>/g, "<b>Всього найменувань</b>"],
];

const PAGE_STYLE = `
  html { background: #f5f5f5; padding: 0; }
  body { box-sizing: border-box; max-width: 960px; margin: 24px auto; padding: 24px 32px; background: #fff; border: 1px solid #bbb; border-radius: 4px; }
  .currency-set { text-align: right; margin-bottom: 8px; }
  .currency-set select { padding: 2px 4px; }
  input.button { border: 1px solid #ff6100; border-radius: 4px; background: #ff6100; color: #fff; padding: 8px 24px; font-weight: 600; }
  input.button:hover { background: #e55700; }
  @media (max-width: 700px) { body { margin: 0; padding: 12px; border: 0; border-radius: 0; overflow-x: auto; } }
  @media print { html, body { background: none; } body { max-width: none; margin: 0; padding: 0; border: 0; } }
`;

/** Вибір валюти: перезавантажуємо документ з іншим `currency` */
const PAGE_SCRIPT = `
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (!el || el.name !== "set-currency") return;
    var url = new URL(location.href);
    url.searchParams.set("currency", el.value);
    location.href = url.toString();
  });
`;

function polish(html: string, base: string) {
  let out = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(
      /<head(\s[^>]*)?>/i,
      `<head$1><base href="${base}/"><meta name="viewport" content="width=device-width, initial-scale=1">`,
    )
    .replace(
      /<\/head>/i,
      `<style>${PAGE_STYLE}</style><script>${PAGE_SCRIPT}</script></head>`,
    );
  for (const [re, to] of LABELS) out = out.replace(re, to);
  return out;
}

/**
 * Проксі для друкованої форми й експорту виписки: ці файли лежать на бекенді
 * за сесією, а браузер ходить на наш домен. Дозволяємо тільки друк і експорт виписок та замовлень,
 * щоб через цей маршрут не можна було прочитати довільну адресу.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const path = params.get("path") ?? "";
  const match =
    /^(\/(?:accounts\/(?:print|export)\/\d+|orders\/\d+\/(?:print|csv)))\/?(\?currency=\d+)?$/.exec(
      path,
    );
  if (!match) {
    return new Response("Bad request", { status: 400 });
  }

  const auth = await getApiAuth();
  if (!auth?.sessionid) return new Response("Unauthorized", { status: 401 });

  const base = new URL(
    process.env.WESTPART_API_URL ?? "https://manage.shopcar.ua/api/graphql/",
  ).origin;

  /* Валюту обирає клієнт у самому документі (?currency=), інакше — гривня */
  const picked = params.get("currency") ?? "";
  const currency = CURRENCIES.has(picked) ? picked : DEFAULT_CURRENCY;
  /* Друк — з вибраною валютою; експорт (csv) лишаємо як є */
  const upstreamPath = /\/print(?:\/|$)/.test(match[1])
    ? `${match[1]}/?currency=${currency}`
    : path;

  const upstream = await fetch(`${base}${upstreamPath}`, {
    headers: {
      cookie: `sessionid=${auth.sessionid}`,
      "user-agent": "Mozilla/5.0",
    },
    cache: "no-store",
  });

  const type = upstream.headers.get("content-type") ?? "";
  if (upstream.ok && /text\/html/i.test(type)) {
    return new Response(polish(await upstream.text(), base), {
      status: upstream.status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
      },
    });
  }

  const headers = new Headers();
  for (const key of ["content-type", "content-disposition"]) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
