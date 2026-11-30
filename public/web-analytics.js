const site = "https://claw-world-island.claw-world-island-leon.workers.dev";
const measurement = "G-H63ND7PMBB";
const preferenceKey = "island:analytics:v1";
const params = new URLSearchParams(location.search);

function redditVisit() {
  return params.get("utm_source") === "reddit" ||
    /^https?:\/\/(?:[a-z0-9-]+\.)*reddit\.com(?:\/|$)/i.test(document.referrer);
}

export function prepareJoinLink(link) {
  const url = new URL(link.getAttribute("href"), location.origin);
  if (redditVisit()) url.searchParams.set("source", "reddit");
  link.href = url.href;
  link.textContent = url.href;
}

const en = document.documentElement.lang === "en";
const landing = ["/", "/en/"].includes(location.pathname) && !location.hash.match(/^#(?:resume|invite)=/) &&
  !["watch","report","play","view","entry"].some(name => params.has(name));
const optOutSignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
const live = location.origin === site;
let preference = "";
try { preference = localStorage.getItem(preferenceKey) || ""; } catch {}
let tracking = false;
function tag() { window.dataLayer.push(arguments); }
function loadAnalytics() {
  if (tracking || !live || !landing || optOutSignal) return;
  tracking = true;
  window.dataLayer = window.dataLayer || [];
  tag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_personalization: "denied", ad_user_data: "denied" });
  tag("js", new Date());
  const page = new URL(location.pathname, site);
  if (redditVisit()) {
    page.searchParams.set("utm_source", "reddit");
    page.searchParams.set("utm_medium", "social");
    if (params.get("utm_campaign") === "island_open") page.searchParams.set("utm_campaign", "island_open");
  }
  let referringSite = "";
  try {
    const ref = new URL(document.referrer);
    if (["https:", "http:"].includes(ref.protocol)) referringSite = ref.origin + "/";
  } catch {}
  tag("config", measurement, {
    page_location: page.href, page_referrer: referringSite, page_title: en ? "Claw World Island" : "共生岛公开赛",
    send_page_view: true, allow_google_signals: false, allow_ad_personalization_signals: false,
    cookie_domain: "none", cookie_flags: "SameSite=Lax;Secure"
  });
  const script = document.createElement("script");
  script.async = true; script.referrerPolicy = "no-referrer";
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurement;
  document.head.append(script);
}
function preferences() {
  const controls = document.querySelector("[data-stat-settings]");
  if (!controls || !landing) {
    if (controls) controls.hidden = true;
    return;
  }
  const panel = document.createElement("section");
  panel.className = "frame stats-choice";
  panel.hidden = true;
  const label = en ? "Website analytics" : "网站访问统计";
  panel.setAttribute("aria-label", label);
  const message = document.createElement("p");
  message.textContent = en ? "Allow Google Analytics to count visits to this page and successful copies of the agent invite?" :
    "允许 Google Analytics 统计首页访问来源和成功复制参赛消息的次数吗？";
  for (const yes of [true, false]) {
    const button = document.createElement("button");
    button.type = "button"; button.className = "quiet";
    button.textContent = yes ? (en ? "Allow" : "允许") : (en ? "Decline" : "不允许");
    button.addEventListener("click", () => {
      preference = yes ? "yes" : "no";
      try { localStorage.setItem(preferenceKey, preference); } catch {}
      panel.hidden = true;
      if (yes) loadAnalytics();
      else if (tracking) {
        tag("consent", "update", { analytics_storage: "denied" });
        window["ga-disable-" + measurement] = true;
        for (const part of document.cookie.split(";")) {
          const name = part.split("=")[0].trim();
          if (name === "_ga" || name === "_ga_" + measurement.slice(2)) document.cookie = name + "=; Path=/; Max-Age=0; SameSite=Lax; Secure";
        }
        location.reload();
      }
    });
    panel.append(button);
  }
  panel.prepend(message);
  document.querySelector("footer").before(panel);
  controls.addEventListener("click", () => { panel.hidden = false; panel.querySelector("button").focus(); });
  if (optOutSignal) { controls.hidden = true; return; }
  if (preference === "yes") loadAnalytics();
  if (!preference) {
    panel.hidden = false;
    // Offer a compact choice in the layout, without obscuring the join instruction.
    const intro = document.querySelector(".invite-box");
    if (intro) { panel.classList.remove("frame"); intro.after(panel); }
  }
}
document.addEventListener("island-invite-copied", () => {
  if (tracking) tag("event", "copy_agent_invite", { page_language: en ? "en" : "zh" });
});
preferences();
