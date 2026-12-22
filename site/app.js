const translations = {
  en: {archive:"CHALLENGE ARCHIVE",title:"KeygenMe\nhint archive.",intro:"Three challenges. Ten hints each. Clues become available on their scheduled release dates.",explore:"Explore hints",challenges:"Challenges",released:"Released hints",total:"Total hints",collection:"THE COLLECTION",choose:"Challenges",timezone:"Release dates · Istanbul (UTC+3)",loading:"Loading hints…",footer:"Made for curious minds.",difficulty:"Difficulty",next:"Next release",first:"First release",hints:"Hints",empty:"No hints have been released yet.",hint:"Hint",locked:"Locked",published:"Released",unscheduled:"Not scheduled",waiting:"Awaiting publication",all:"All hints released",days:"d",hours:"h",minutes:"m",seconds:"s",download:"Download",unavailable:"Link not set",error:"Unable to load hints. Please try again later."},
  tr: {archive:"İPUCU ARŞİVİ",title:"KeygenMe\nipucu arşivi.",intro:"Üç challenge. Her biri için on ipucu. İpuçları planlanan tarihlerde yayınlanır.",explore:"İpuçlarını incele",challenges:"Challenge",released:"Yayınlanan ipucu",total:"Toplam ipucu",collection:"CHALLENGE ARŞİVİ",choose:"Challenge'lar",timezone:"Yayın tarihleri · İstanbul (UTC+3)",loading:"İpuçları yükleniyor…",footer:"Merak edenler için.",difficulty:"Zorluk",next:"Sonraki yayın",first:"İlk yayın",hints:"İpuçları",empty:"Henüz hiç ipucu yayınlanmadı.",hint:"İpucu",locked:"Kilitli",published:"Yayınlandı",unscheduled:"Tarih belirlenmedi",waiting:"Yayın bekleniyor",all:"Tüm ipuçları yayınlandı",days:"g",hours:"sa",minutes:"dk",seconds:"sn",download:"İndir",unavailable:"Bağlantı eklenmedi",error:"İpuçları yüklenemedi. Lütfen daha sonra tekrar dene."}
};
let language = "en";
try { language = localStorage.getItem("hint-language") === "tr" ? "tr" : "en"; } catch {}
let challenges = [];
let links = {};
let loadState = "loading";
const grid = document.getElementById("challenge-grid");
const t = key => translations[language][key];
const element = (tag, className, value) => {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (value !== undefined) item.textContent = value;
  return item;
};
function dateLabel(date) {
  return new Intl.DateTimeFormat(language === "tr" ? "tr-TR" : "en-GB", {timeZone:"Europe/Istanbul",day:"numeric",month:"short",year:"numeric"}).format(new Date(date + "T00:00:00+03:00"));
}
function updateCountdowns() {
  document.querySelectorAll("[data-countdown]").forEach(node => {
    const timestamp = Date.parse(node.dataset.countdown + "T00:00:00+03:00");
    const remaining = Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
    if (!remaining) { node.textContent = t("waiting"); return; }
    const d = Math.floor(remaining/86400), h = Math.floor(remaining%86400/3600), m = Math.floor(remaining%3600/60), s = remaining%60;
    node.textContent = [d+t("days"),String(h).padStart(2,"0")+t("hours"),String(m).padStart(2,"0")+t("minutes"),String(s).padStart(2,"0")+t("seconds")].join(" ");
  });
}
function linkButton(label, raw, secondary = false) {
  let url;
  if (typeof raw === "string") {
    try { const parsed = new URL(raw); if (parsed.protocol === "https:" && !parsed.username && !parsed.password) url = parsed.href; } catch {}
  }
  const button = element(url ? "a" : "span", secondary ? "action secondary" : "action", label + (url ? " ↗" : ""));
  if (url) { button.href = url; button.target = "_blank"; button.rel = "noopener noreferrer"; }
  else { button.setAttribute("aria-disabled","true"); button.title = t("unavailable"); }
  return button;
}
function render() {
  document.documentElement.lang = language;
  document.querySelectorAll("[data-i18n]").forEach(node => {
    const value = t(node.dataset.i18n);
    node.textContent = value;
  });
  document.querySelectorAll("[data-language]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.language === language)));
  const opened = new Set([...grid.querySelectorAll("details[open]")].map(item => item.dataset.id));
  grid.replaceChildren();
  if (loadState !== "ready") { grid.append(element("p","loading",t(loadState))); return; }
  document.getElementById("released-total").textContent = String(challenges.reduce((sum,c)=>sum+c.hints.length,0)).padStart(2,"0");
  document.querySelector("#archive-meter i").style.width = (challenges.reduce((sum,c)=>sum+c.hints.length,0)/30*100)+"%";
  challenges.forEach((challenge,index) => {
    const article = element("article","challenge");
    article.dataset.theme = ["violet","indigo","lilac"][index] || "violet";
    const head = element("div","challenge-header");
    const art = element("div","challenge-art");
    art.setAttribute("aria-hidden","true");
    const canvas = element("canvas","");
    canvas.dataset.shape = String(index);
    art.append(canvas,element("span","art-symbol",challenge.symbol));
    const top = element("div","challenge-top");
    const difficulty = element("div","difficulty",t("difficulty"));
    difficulty.append(element("strong","",challenge.difficulty+"/10"));
    top.append(difficulty);
    const meter = element("div","meter");
    meter.setAttribute("aria-hidden","true");
    for(let i=0;i<10;i++) meter.append(element("i",i<challenge.difficulty?"filled":""));
    const release = element("div","release-pane");
    const next = challenge.schedule.find(slot=>!challenge.hints.some(hint=>hint.number===slot.number));
    const releaseRow = element("div","release-row");
    releaseRow.append(element("span","release-label",t(challenge.hints.length===0?"first":"next")),element("span","release-date",next?.date?dateLabel(next.date):"—"));
    const clock = element("p","countdown",challenge.hints.length===10?t("all"):next?.date?"":t("unscheduled"));
    if(next?.date) clock.dataset.countdown=next.date;
    release.append(releaseRow,clock);
    const actions = element("div","challenge-actions");
    const config = links[challenge.id] || {};
    actions.append(linkButton(t("download"),config.download),linkButton("VirusTotal",config.virustotal,true));
    head.append(art,element("h2","",challenge.name),top,meter,release,actions);
    const hintsHeader = element("div","hints-header");
    hintsHeader.append(element("span","",t("hints")),element("span","",challenge.hints.length+" / 10"));
    const pane = element("div","hints-pane");
    pane.append(hintsHeader);
    if(!challenge.hints.length) pane.append(element("div","empty-state",t("empty")));
    const list = element("ol","hint-list");
    for (let i=1;i<=10;i++) {
      const hint = challenge.hints.find(h=>h.number===i);
      const slot = challenge.schedule.find(s=>s.number===i);
      const li = element("li",hint?"hint":"hint locked");
      const line = element(hint?"summary":"div","hint-line");
      line.append(element("span","hint-number",String(i).padStart(2,"0")),element("span","hint-title",t("hint")+" "+i));
      if(hint) {
        const detail = element("details","");
        detail.dataset.id = challenge.id+"-"+i;
        detail.open = opened.has(detail.dataset.id);
        line.append(element("span","hint-status",dateLabel(hint.date)),element("span","chevron","⌄"));
        detail.append(line,element("p","hint-text",hint[language]));
        li.append(detail);
      } else {
        const lock = element("span","lock");
        lock.setAttribute("aria-hidden","true");
        line.append(element("span","hint-status",slot?.date?dateLabel(slot.date):t("locked")),lock);
        li.append(line);
      }
      list.append(li);
    }
    pane.append(list);
    article.append(head,pane);
    grid.append(article);
  });
  updateCountdowns();
  setTimeout(() => grid.classList.add("loaded"), 1000);
  document.dispatchEvent(new Event("challenges-rendered"));
}
document.querySelectorAll("[data-language]").forEach(button => button.addEventListener("click", () => {
  language = button.dataset.language;
  try { localStorage.setItem("hint-language",language); } catch {}
  render();
}));
async function load() {
  try {
    const response = await fetch("hints.json",{cache:"no-store"});
    if(!response.ok) throw new Error();
    const data = await response.json();
    try {
      const linksResponse = await fetch("links.json",{cache:"no-store"});
      if(linksResponse.ok) {
        const config = await linksResponse.json();
        if(config && typeof config === "object" && !Array.isArray(config)) links = config;
      }
    } catch {}
    challenges = data.challenges;
    loadState = "ready";
  } catch {
    loadState = "error";
  }
  render();
}
render();
load();
setInterval(updateCountdowns,1000);
setInterval(load,300000);
