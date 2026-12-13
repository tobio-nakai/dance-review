"use strict";
const SHEET_ID = "1ZKoferPylqi1xnc-9_eHcXPEq7PzU6wPIi9APrea8rg";
const $ = id => document.getElementById(id);
const str = v => v == null ? "" : String(v).trim();
const defaults = {"サイト名":"TOBIO DANCE REVIEW","英語ラベル":"INDEPENDENT DANCE JOURNAL","サブタイトル":"舞踊評論アーカイブ｜舞踊・身体・音楽・舞台芸術","著者表記":"トビオ","サイト紹介文":"トビオによる舞踊評論・舞台芸術研究の公開目録。","PDF利用案内":""};
const requiredHeaders=["評論ID","掲載","表示順","対象・団体","作品名","副題","分類","ジャンル","キーワード","紹介文","Note URL","Instagram URL","PDF URL","表紙画像URL","PDFページ数","PDF容量表示","公開日","版"];
function querySheet(gid,range,query){
  return new Promise((resolve,reject)=>{
    const callback="tdrResponse"+gid+"_"+Date.now()+"_"+Math.random().toString(36).slice(2);
    const script=document.createElement("script");
    let settled=false;
    let timer;
    function finish(error,data){
      if(settled)return;
      settled=true;clearTimeout(timer);script.remove();
      delete window[callback];
      error?reject(error):resolve(data);
    }
    window[callback]=response=>{
      if(response?.status!=="ok"||!response.table) return finish(new Error("Google Sheets の応答エラー"));
      finish(null,response.table);
    };
    script.onerror=()=>finish(new Error("Google Sheets に接続できません"));
    const u=new URL("https://docs.google.com/spreadsheets/d/"+SHEET_ID+"/gviz/tq");
    u.searchParams.set("gid",String(gid));
    u.searchParams.set("range",range);
    u.searchParams.set("headers","1");
    u.searchParams.set("tq",query);
    u.searchParams.set("tqx","out:json;responseHandler:"+callback);
    u.searchParams.set("_",String(Date.now()));
    script.src=u.href;script.async=true;
    timer=setTimeout(()=>finish(new Error("読み込み時間を超過しました")),15000);
    document.head.append(script);
  });
}
function tableRows(table){
  const headers=table.cols.map(c=>str(c.label));
  return {headers,rows:table.rows.map(row=>Object.fromEntries(headers.map((h,i)=>[h,{v:row.c[i]?.v??null,f:row.c[i]?.f??null}])) )};
}
function parseSettings(table){
  const {headers,rows}=tableRows(table);
  if(!headers.includes("設定項目")||!headers.includes("設定値"))throw new Error("サイト設定の見出しを確認してください");
  const settings={...defaults};
  for(const row of rows){
    const key=str(row["設定項目"]?.v);
    if(Object.prototype.hasOwnProperty.call(defaults,key))settings[key]=str(row["設定値"]?.v);
  }
  if(!settings["サイト名"])settings["サイト名"]=defaults["サイト名"];
  return settings;
}
function parseReviews(table){
  const {headers,rows}=tableRows(table);
  if(requiredHeaders.some(h=>!headers.includes(h)))throw new Error("評論一覧の見出しを確認してください");
  const seen=new Set();
  return rows.filter(row=>row["掲載"]?.v===true&&str(row["評論ID"]?.v)&&str(row["作品名"]?.v)).map(row=>{
    const item=Object.fromEntries(requiredHeaders.map(h=>[h,str(h==="公開日"?(row[h]?.f??row[h]?.v):row[h]?.v)]));
    if(seen.has(item["評論ID"]))throw new Error("評論IDが重複しています");
    seen.add(item["評論ID"]);return item;
  }).sort((a,b)=>{
    const order=x=>x["表示順"]!==""&&Number.isFinite(Number(x["表示順"]))?Number(x["表示順"]):Infinity;
    return order(a)-order(b)||a["評論ID"].localeCompare(b["評論ID"],"ja",{numeric:true});
  });
}
function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
function safeUrl(value){
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}
}
function link(url,cls,aria){
  const a=el("a",cls);a.href=url;a.target="_blank";a.rel="noopener noreferrer";if(aria)a.setAttribute("aria-label",aria);return a;
}
function coverPlaceholder(){return el("div","cover-image-placeholder","DANCE REVIEW");}
function renderEntry(r,s){
  const title=r["作品名"],id=r["評論ID"];
  const article=el("article","entry");
  const urls=[safeUrl(r["Note URL"]),safeUrl(r["Instagram URL"]),safeUrl(r["PDF URL"])];
  const best=urls[2]||urls[0]||urls[1];
  const coverLink=best?link(best,"cover-link",title+" を読む"):el("div","cover-link");
  const cover=el("div","cover");
  cover.append(el("div","cover-top",s["サイト名"]+" / "+id));
  const imageUrl=safeUrl(r["表紙画像URL"]);
  if(imageUrl){
    const img=el("img");img.src=imageUrl;img.alt=title+" の掲載ビジュアル";img.referrerPolicy="no-referrer";img.loading="lazy";img.width=1170;img.height=612;img.addEventListener("error",()=>img.replaceWith(coverPlaceholder()),{once:true});cover.append(img);
  }else cover.append(coverPlaceholder());
  const titleGroup=el("div");const ct=el("div","cover-title");
  if(title==="Welcome to KAGUWA"){ct.append(document.createTextNode("Welcome to"),el("strong","","KAGUWA"));}
  else ct.append(el("strong","",title));
  titleGroup.append(ct);if(r["副題"])titleGroup.append(el("div","cover-sub",r["副題"]));
  cover.append(titleGroup);coverLink.append(cover);article.append(coverLink);
  const content=el("div");
  content.append(el("div","label",["REVIEW "+id.replace(/^TDR-/,""),r["分類"]].filter(Boolean).join(" / ")));
  const h=el("h3","",r["対象・団体"]);h.append(el("em","",title));content.append(h);
  if(r["副題"])content.append(el("p","subheading",r["副題"]));
  const meta=[s["著者表記"]?"文："+s["著者表記"]:"",r["公開日"],r["版"]].filter(Boolean).join("　／　");
  if(meta)content.append(el("div","meta",meta));
  if(r["紹介文"])content.append(el("p","desc",r["紹介文"]));
  const tags=[r["ジャンル"],r["キーワード"]].filter(Boolean).join("　／　");if(tags)content.append(el("div","tags",tags));
  const links=el("div","links");
  const pdfDetail=[r["PDFページ数"]?r["PDFページ数"]+"ページ":"",r["PDF容量表示"]].filter(Boolean).join("・");
  const specs=[["noteで読む ↗","評論本編"],["Instagram ↗","圧縮版・写真"],["雑誌PDFを読む ↗",pdfDetail||"雑誌編集版"]];
  urls.forEach((url,i)=>{if(url){const a=link(url);a.append(document.createTextNode(specs[i][0]),el("small","",specs[i][1]));links.append(a);}});
  if(links.childElementCount)content.append(links);article.append(content);return article;
}
function normalizeSearch(value){return String(value??"").normalize("NFKC").toLocaleLowerCase("ja").trim();}
function genresFor(review){return [...new Set(String(review["ジャンル"]??"").normalize("NFKC").split(/[、,\/;|\n]+/).map(x=>x.trim()).filter(Boolean))];}
function yearFor(review){const s=String(review["公開日"]??"").normalize("NFKC").trim();const m=s.match(/(?:^|[^\d])((?:19|20)\d{2})(?!\d)/);return m?m[1]:"";}
function filterReviews(reviews,keyword,genre,year){
  const tokens=normalizeSearch(keyword).split(/\s+/).filter(Boolean);
  return reviews.filter(r=>{
    const haystack=normalizeSearch(["評論ID","対象・団体","作品名","副題","分類","ジャンル","キーワード","紹介文","公開日","版"].map(k=>r[k]??"").join(" "));
    return tokens.every(t=>haystack.includes(t))&&(!genre||(genre==="__unset__"?!genresFor(r).length:genresFor(r).includes(genre)))&&(!year||(year==="__unset__"?!yearFor(r):yearFor(r)===year));
  });
}

let archiveState=null;
function optionsFor(select,values,allLabel,hasUnset){
  const previous=select.value;
  const opts=[["",allLabel],...values.map(v=>[v,v]),...(hasUnset?[["__unset__","未設定"]]:[])];
  select.replaceChildren(...opts.map(([value,label])=>{const o=el("option","",label);o.value=value;return o;}));
  if(opts.some(([v])=>v===previous))select.value=previous;
}
function setupFilters(reviews){
  if(!$("filters"))return;
  const genres=[...new Set(reviews.flatMap(genresFor))].sort((a,b)=>a.localeCompare(b,"ja"));
  const years=[...new Set(reviews.map(yearFor).filter(Boolean))].sort((a,b)=>Number(b)-Number(a));
  optionsFor($("genreFilter"),genres,"すべてのジャンル",reviews.some(r=>!genresFor(r).length));
  optionsFor($("yearFilter"),years,"すべての公開年",reviews.some(r=>!yearFor(r)));
  $("filters").hidden=false;
}
function applyFilters(){
  if(!archiveState)return;
  const {settings,reviews}=archiveState;
  const keyword=$("keywordFilter")?.value??"";
  const genre=$("genreFilter")?.value??"";
  const year=$("yearFilter")?.value??"";
  const filtered=filterReviews(reviews,keyword,genre,year);
  $("count").textContent=(keyword.trim()||genre||year)?filtered.length+" / "+reviews.length+" 件":String(reviews.length).padStart(2,"0")+(reviews.length===1?" REVIEW":" REVIEWS");
  $("entries").replaceChildren(...filtered.map(r=>renderEntry(r,settings)));
  $("status").textContent=!reviews.length?"公開中の評論はありません。":!filtered.length?"条件に一致する評論がありません。検索条件を変更してください。":"";
}
function bindFilters(){
  if(!$("filters"))return;
  $("keywordFilter").addEventListener("input",applyFilters);
  $("genreFilter").addEventListener("change",applyFilters);
  $("yearFilter").addEventListener("change",applyFilters);
  $("clearFilters").addEventListener("click",()=>{
    $("keywordFilter").value="";$("genreFilter").value="";$("yearFilter").value="";
    applyFilters();$("keywordFilter").focus();
  });
}

function render(settings,reviews){
  $("mast").textContent=settings["サイト名"];document.title=settings["サイト名"]+" | 舞踊評論アーカイブ";
  $("eyebrow").textContent=settings["英語ラベル"];$("subtitle").textContent=settings["サブタイトル"];
  $("aboutText").textContent=settings["サイト紹介文"];$("pdfInfo").textContent=settings["PDF利用案内"];
  $("footerText").textContent=settings["サイト名"]+" / ARCHIVE";
  archiveState={settings,reviews};setupFilters(reviews);applyFilters();
}
async function loadArchive(){
  archiveState=null;if($("filters"))$("filters").hidden=true;
  $("status").textContent="評論を読み込んでいます…";$("entries").replaceChildren();$("count").textContent="—";
  try{
    const [settingsTable,reviewsTable]=await Promise.all([
      querySheet(101,"A1:B100","select A,B"),
      querySheet(0,"A1:R","select * where B = true")
    ]);
    render(parseSettings(settingsTable),parseReviews(reviewsTable));
  }catch(err){
    console.error(err);$("entries").replaceChildren();
    const button=el("button","","再読み込み");button.type="button";button.addEventListener("click",loadArchive);
    $("status").replaceChildren(document.createTextNode("評論を読み込めませんでした。通信状況をご確認ください。 "),button);
  }
}
bindFilters();
loadArchive();
