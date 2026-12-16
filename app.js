const SUBJECTS = [
  {slug:"mathematics",name:"Mathematics",short:"Maths",code:"9709",icon:"∑",desc:"Pure Mathematics, Statistics and Mechanics.",progress:68,done:17,total:25},
  {slug:"physics",name:"Physics",code:"9702",icon:"⚛",desc:"Theory, practical and experimental papers.",progress:42,done:9,total:21},
  {slug:"biology",name:"Biology",code:"9700",icon:"⌁",desc:"Written papers and practical examinations.",progress:80,done:20,total:25},
  {slug:"chemistry",name:"Chemistry",code:"9701",icon:"⚗",desc:"Theory, practical and structured questions.",progress:55,done:12,total:22},
  {slug:"economics",name:"Economics",code:"9708",icon:"↗",desc:"Multiple choice, data response and essays.",progress:37,done:7,total:19},
  {slug:"computer-science",name:"Computer Science",code:"9618",icon:"⌘",desc:"Theory, programming and practical papers.",progress:83,done:19,total:23},
  {slug:"psychology",name:"Psychology",code:"9990",icon:"◉",desc:"Approaches, research and specialist options.",progress:49,done:10,total:20},
  {slug:"business",name:"Business",code:"9609",icon:"▣",desc:"Business concepts, data response and strategy.",progress:58,done:11,total:19}
];

const DEMO_PAPERS = [
  {id:"9709_s25_qp_12",title:"Pure Mathematics 1",kind:"Question Paper",code:"9709_s25_qp_12",done:false},
  {id:"9709_s25_qp_32",title:"Pure Mathematics 3",kind:"Question Paper",code:"9709_s25_qp_32",done:true},
  {id:"9709_s25_qp_42",title:"Probability & Statistics 1",kind:"Question Paper",code:"9709_s25_qp_42",done:false}
];

const ICONS = {
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  chart:'<path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9z"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
  chevron:'<path d="m7 10 5 5 5-5"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  sparkles:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  chevronLeft:'<path d="m15 18-6-6 6-6"/>',
  chevronRight:'<path d="m9 18 6-6-6-6"/>',
  bookOpen:'<path d="M12 7v14M3 4h6a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H3zM21 4h-6a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h6z"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
};

function icon(name) {
  return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.sparkles) + '</svg>';
}
function hydrateIcons(root) {
  (root || document).querySelectorAll("[data-icon]").forEach(function(el) {
    el.innerHTML = icon(el.getAttribute("data-icon"));
  });
}
function esc(value) {
  return String(value).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
}
function route() { return (location.hash || "#/home").slice(1).split("?")[0]; }
function go(path) { location.hash = path; closeMobileNav(); }
function getSubject(slug) { return SUBJECTS.find(function(s){return s.slug===slug;}) || SUBJECTS[0]; }
function greet() {
  var hour = new Date().getHours();
  return hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";
}
function toast(message) {
  var root = document.getElementById("toastRoot");
  var node = document.createElement("div");
  node.className = "toast";
  node.innerHTML = icon("sparkles") + "<span>" + esc(message) + "</span>";
  root.appendChild(node);
  setTimeout(function(){node.remove();},2800);
}
function subjectCard(s) {
  return '<button class="subject-card" data-route="#/subject/' + s.slug + '">' +
    '<div class="subject-card-top"><span class="subject-icon">' + esc(s.icon) + '</span><span class="subject-code">' + s.code + '</span></div>' +
    '<h3>' + esc(s.name) + '</h3><p>' + esc(s.desc) + '</p>' +
    '<div class="progress-track"><div class="progress-fill" style="width:' + s.progress + '%"></div></div>' +
    '<div class="subject-progress-meta"><span>' + s.done + ' / ' + s.total + ' papers</span><span>' + s.progress + '%</span></div></button>';
}
function heading(eyebrow,title,subtitle,action) {
  return '<div class="page-heading"><div><div class="eyebrow">' + eyebrow + '</div><h1>' + title + '</h1><p class="page-subtitle">' + subtitle + '</p></div>' + (action || '') + '</div>';
}
function sectionTitle(title,sub,action) {
  return '<div class="section-heading"><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (action || '') + '</div>';
}
function dashboard() {
  var recent = DEMO_PAPERS.map(function(p) {
    return '<div class="paper-row"><span class="paper-file-icon">' + icon("file") + '</span><div class="paper-row-main"><strong>' + p.title + '</strong><small>' + p.code + ' · May / June 2025</small></div><span class="status-chip ' + (p.done?'done':'') + '"><span class="status-dot"></span>' + (p.done?'completed':'not started') + '</span><button class="btn btn-sm" data-route="#/viewer/' + p.id + '">Open ' + icon("arrow") + '</button></div>';
  }).join("");
  return '<section class="welcome-panel"><div class="welcome-copy"><div class="eyebrow">your study space</div><h1>' + greet() + '</h1><p>What are we working on <span>tonight?</span></p><div class="welcome-meta"><span class="dot"></span><span>Your workspace is ready</span><span>·</span><span>Demo account</span></div></div><div class="welcome-decoration">' + icon("target") + '</div></section>' +
    '<div class="quick-actions">' +
      '<button class="quick-action" data-action="focus-search"><span class="quick-action-icon">' + icon("search") + '</span><span class="quick-action-copy"><strong>Find a paper</strong><small>Search by code, year or subject</small></span></button>' +
      '<button class="quick-action" data-route="#/calendar"><span class="quick-action-icon">' + icon("calendar") + '</span><span class="quick-action-copy"><strong>Open calendar</strong><small>View your scheduled revision</small></span></button>' +
      '<button class="quick-action" data-route="#/progress"><span class="quick-action-icon">' + icon("chart") + '</span><span class="quick-action-copy"><strong>View progress</strong><small>Track your revision</small></span></button>' +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="card stat-card"><div class="stat-top"><span>papers completed</span>' + icon("check") + '</div><div class="stat-value">24</div><div class="stat-caption">Across all subjects</div></div>' +
      '<div class="card stat-card"><div class="stat-top"><span>this week</span>' + icon("clock") + '</div><div class="stat-value">6</div><div class="stat-caption">Practice sessions</div></div>' +
      '<div class="card stat-card"><div class="stat-top"><span>average score</span>' + icon("chart") + '</div><div class="stat-value">78%</div><div class="stat-caption">From recorded attempts</div></div>' +
      '<div class="card stat-card"><div class="stat-top"><span>up next</span>' + icon("calendar") + '</div><div class="stat-value">2</div><div class="stat-caption">Papers scheduled</div></div>' +
    '</div>' +
    '<section class="dashboard-section">' + sectionTitle("Continue revising","Pick up where you left off.",'<a class="text-link" href="#/subjects">Browse papers ' + icon("arrow") + '</a>') +
      '<div class="paper-list">' + recent + '</div></section>' +
    '<section class="dashboard-section">' + sectionTitle("Your subjects","Your selected Cambridge subjects.",'<a class="text-link" href="#/subjects">All subjects ' + icon("arrow") + '</a>') +
      '<div class="subject-grid">' + SUBJECTS.map(subjectCard).join("") + '</div></section>';
}
function subjectsPage() {
  return heading("your library","Your subjects","Choose a subject to browse examination papers and study resources.") +
    '<div class="filter-row"><button class="filter-chip active">All subjects</button><button class="filter-chip" data-action="show-toast" data-message="AS & A Level filter selected">AS & A Level</button><button class="filter-chip" data-action="show-toast" data-message="Favourites are a future feature">Favourites</button><span class="small-label" style="margin-left:auto">8 subjects</span></div>' +
    '<div class="subject-grid">' + SUBJECTS.map(subjectCard).join("") + '</div>';
}
function subjectPage(slug) {
  var s = getSubject(slug);
  var years = [2025,2024,2023,2022,2021,2020];
  return '<div class="page-heading"><div><div class="eyebrow"><a href="#/subjects">subjects</a> / ' + esc(s.short || s.name.toLowerCase()) + '</div><div style="display:flex;align-items:center;gap:14px"><span class="subject-icon" style="width:51px;height:51px;font-size:23px">' + esc(s.icon) + '</span><div><h1>' + esc(s.name) + '</h1><p class="page-subtitle">Cambridge ' + s.code + ' · AS & A Level</p></div></div></div><button class="btn" data-action="show-toast" data-message="Added to favourites in this demo">' + icon("target") + ' Favourite</button></div>' +
    '<div class="tab-row"><button class="tab active">Papers</button><button class="tab" data-action="show-toast" data-message="Syllabus section is a layout preview">Syllabus</button><button class="tab" data-route="#/resources">Resources</button><button class="tab" data-route="#/progress">Statistics</button></div>' +
    sectionTitle("Examination series","Select an examination year to view available sessions.") +
    '<div class="year-grid">' + years.map(function(y,i){return '<button class="year-card ' + (i===0?'active':'') + '" data-route="#/papers/' + s.slug + '/' + y + '/mj"><span class="year-icon">' + icon("folder") + '</span><span class="year-copy"><strong>' + y + '</strong><small>' + (y===2025?'3 examination series':'3 series · demo structure') + '</small></span><span class="year-arrow">' + icon("arrow") + '</span></button>';}).join("") + '</div>' +
    '<div class="empty-state" style="margin-top:16px">' + icon("layers") + '<strong>More resources, one organised place.</strong><p>This preview demonstrates the subject structure. No examination papers or downloadable files are included.</p></div>';
}
function papersPage(slug,year,session) {
  var s=getSubject(slug);
  var papers = [
    {title:"Paper 1 · Multiple Choice",code:s.code+"_s25_qp_11",kind:"QP"},
    {title:"Paper 2 · Structured Questions",code:s.code+"_s25_qp_21",kind:"QP"},
    {title:"Paper 3 · Advanced",code:s.code+"_s25_qp_31",kind:"QP"}
  ];
  return '<div class="page-heading"><div><div class="eyebrow"><a href="#/subjects">subjects</a> / <a href="#/subject/' + s.slug + '">' + esc(s.short||s.name.toLowerCase()) + '</a> / ' + year + '</div><h1>May / June ' + year + '</h1><p class="page-subtitle">' + esc(s.name) + ' (' + s.code + ') · ' + (session==="mj"?"May / June":"October / November") + '</p></div><button class="btn" data-action="show-toast" data-message="Session filter menu preview">All papers ' + icon("chevron") + '</button></div>' +
    '<div class="filter-row"><button class="filter-chip active">All papers</button><button class="filter-chip" data-action="show-toast" data-message="Question Paper filter selected">Question Papers</button><button class="filter-chip" data-action="show-toast" data-message="Mark Scheme filter selected">Mark Schemes</button><button class="filter-chip" data-action="show-toast" data-message="Examiner Report filter selected">Examiner Reports</button></div>' +
    '<div class="split-layout"><section><div class="paper-list">' + papers.map(function(p,i){
      var id=s.slug+"-"+year+"-"+i;
      return '<div class="paper-row"><span class="paper-file-icon">' + icon("file") + '</span><div class="paper-row-main"><strong>' + p.title + '</strong><small>' + p.code + ' · ' + (i===0?'40 marks':'Structured paper') + '</small></div><div class="paper-row-actions"><button class="btn btn-primary btn-sm" data-route="#/viewer/' + id + '">Question Paper ' + icon("arrow") + '</button><button class="btn btn-sm" data-route="#/viewer/' + id + '?type=ms">Mark Scheme</button><button class="btn btn-sm btn-quiet" data-action="schedule-paper" data-code="' + p.code + '">+' + icon("calendar") + '</button></div></div>';
    }).join("") + '</div></section><aside class="card side-info"><div class="eyebrow">session overview</div><h2 style="margin:0 0 9px">Your paper set</h2><p class="page-subtitle">A sample examination session to demonstrate the browsing layout.</p><div class="info-line"><span>Subject</span><strong>' + esc(s.name) + '</strong></div><div class="info-line"><span>Year</span><strong>' + year + '</strong></div><div class="info-line"><span>Session</span><strong>May / June</strong></div><div class="info-line"><span>Question papers</span><strong>3 demo entries</strong></div><div class="info-line"><span>Mark schemes</span><strong>3 demo entries</strong></div><p style="color:var(--quiet);font-size:10px;line-height:1.6;margin:14px 0 0">Buttons open placeholder screens. No original examination material is stored in this project.</p></aside></div>';
}
function viewerPage(id,type) {
  var isMs=type==="ms";
  return '<div class="page-heading"><div><div class="eyebrow">paper viewer / preview mode</div><h1>' + (isMs?"Mark Scheme":"Question Paper") + '</h1><p class="page-subtitle">' + esc(id) + ' · interface demonstration</p></div><button class="btn" data-route="#/papers/mathematics/2025/mj">' + icon("chevronLeft") + ' Return to papers</button></div>' +
    '<div class="viewer-shell"><div class="viewer-toolbar"><div class="viewer-toolbar-group"><button class="btn btn-sm ' + (!isMs?'btn-primary':'') + '" data-route="#/viewer/' + id + '">Question Paper</button><button class="btn btn-sm ' + (isMs?'btn-primary':'') + '" data-route="#/viewer/' + id + '?type=ms">Mark Scheme</button></div><div class="viewer-toolbar-group"><button class="btn btn-sm" data-action="show-toast" data-message="Zoom controls are demo-only">−　100%　+</button><button class="btn btn-sm" data-action="show-toast" data-message="No PDF file is included in this prototype">' + icon("download") + ' Download</button><button class="btn btn-sm" data-action="show-toast" data-message="Raw PDF opening is not available without a paper file">Open raw PDF ' + icon("arrow") + '</button></div></div><div class="viewer-stage"><article class="mock-document"><div class="doc-brand">Cambridge Assessment<br>International Education</div><h3>Cambridge International AS & A Level</h3><p style="font-weight:bold;text-transform:uppercase;margin-top:22px">' + (isMs?"MARK SCHEME":"SAMPLE QUESTION PAPER") + '</p><p style="text-align:right">DEMO / 0000 / 00</p><div class="doc-line"></div><div class="doc-title">Cashew Papers 2.0<br>Viewer layout preview</div><p>This is a visual placeholder used to test the document viewer layout. No Cambridge examination paper or mark scheme is included.</p><div class="doc-line"></div><div class="doc-question"><strong>Section A</strong><p>Sample document content will appear here when a real paper is connected to the viewer.</p><div class="doc-placeholder"></div><div class="doc-placeholder" style="width:75%"></div><div class="doc-placeholder" style="width:84%"></div></div><div class="doc-question"><strong>Section B</strong><p>The final product will display the original PDF, with navigation and related resources in the toolbar above.</p><div class="doc-placeholder"></div><div class="doc-placeholder" style="width:70%"></div></div></article></div></div>';
}
function markingPage(id) {
  return '<div class="page-heading"><div><div class="eyebrow">practice / marking tool</div><h1>Mark your paper</h1><p class="page-subtitle">' + esc(id) + ' · MCQ interface preview</p></div><button class="btn" data-route="#/papers/mathematics/2025/mj">Return to papers</button></div>' +
    '<div class="mark-layout"><aside class="card question-map"><div class="card-head"><h2>Questions</h2><span class="small-label">1 / 25</span></div><p class="page-subtitle">Navigate between questions.</p><div class="question-map-grid">' + Array.from({length:25},function(_,i){return '<button class="question-number ' + (i===0?'active':'') + '" data-question="' + (i+1) + '">' + (i+1) + '</button>';}).join("") + '</div><div style="display:grid;gap:9px;margin-top:19px;color:var(--quiet);font-size:10px"><span>● Current question</span><span style="color:var(--green)">● Answered</span><span>○ Unanswered</span></div></aside><section class="card question-panel"><div class="small-label">sample question · layout only</div><h2 style="margin-top:12px">Question 1</h2><p class="question-prompt">This is placeholder question text to demonstrate the MCQ marking interface. The actual question bank and answer key have not been added.</p><div class="answer-options">' + ["Option A","Option B","Option C","Option D"].map(function(v,i){return '<button class="answer-option" data-answer="' + i + '"><span class="answer-letter">' + "ABCD"[i] + '</span>' + v + '</button>';}).join("") + '</div><div class="question-footer"><button class="btn" data-action="show-toast" data-message="Already at the first question">Previous</button><span class="small-label">1 of 25</span><button class="btn btn-primary" data-action="next-question">Next ' + icon("arrow") + '</button></div><div style="margin-top:15px;text-align:right"><button class="btn btn-primary" data-action="submit-mcq">Submit answers</button></div></section></div>';
}
var calendarCursor = new Date();
calendarCursor.setDate(1);
var DEMO_EVENTS = [
  {date:dateKey(new Date(calendarCursor.getFullYear(),calendarCursor.getMonth(),Math.min(8,daysInMonth(calendarCursor.getFullYear(),calendarCursor.getMonth())))),title:"9709 · Pure 1",color:""},
  {date:dateKey(new Date(calendarCursor.getFullYear(),calendarCursor.getMonth(),Math.min(15,daysInMonth(calendarCursor.getFullYear(),calendarCursor.getMonth())))),title:"9702 · Physics P2",color:"blue"}
];
function dateKey(d) { return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function daysInMonth(y,m) { return new Date(y,m+1,0).getDate(); }
function loadEvents() { try { return JSON.parse(localStorage.getItem("cashew-preview-events") || "null") || DEMO_EVENTS.slice(); } catch(e) { return DEMO_EVENTS.slice(); } }
var events = loadEvents();
function saveEvents() { try { localStorage.setItem("cashew-preview-events",JSON.stringify(events)); } catch(e) {} }
function calendarPage() {
  var y=calendarCursor.getFullYear(),m=calendarCursor.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,days=daysInMonth(y,m);
  var cells="";
  var total=Math.ceil((start+days)/7)*7;
  for(var i=0;i<total;i++){
    var d=i-start+1,dt=new Date(y,m,d),outside=d<1||d>days,ev=events.filter(function(e){return e.date===dateKey(dt);});
    cells += '<button class="calendar-cell ' + (outside?'outside ':'') + (dateKey(dt)===dateKey(new Date())?'today':'') + '" data-date="' + dateKey(dt) + '"><span class="calendar-date">' + dt.getDate() + '</span>' + ev.map(function(e){return '<span class="calendar-event ' + (e.color||'') + '">' + esc(e.title) + '</span>';}).join("") + '</button>';
  }
  return heading("your plan","Your calendar","Keep your revision sessions organised and flexible.",'<button class="btn btn-primary" data-action="add-event">' + icon("plus") + ' Add paper</button>') +
    '<div class="card card-pad"><div class="calendar-toolbar"><div class="calendar-month"><h2>' + calendarCursor.toLocaleDateString("en-GB",{month:"long",year:"numeric"}) + '</h2><div class="calendar-nav"><button class="btn btn-sm" data-action="prev-month">' + icon("chevronLeft") + '</button><button class="btn btn-sm" data-action="next-month">' + icon("chevronRight") + '</button></div></div><div class="filter-row" style="margin:0"><button class="filter-chip active" data-action="calendar-month">Month</button><button class="filter-chip" data-action="calendar-agenda">Agenda</button></div></div><div class="calendar-grid">' + ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(function(v){return '<div class="calendar-day-label">' + v + '</div>';}).join("") + cells + '</div></div>' +
    '<section class="dashboard-section">' + sectionTitle("Upcoming sessions","A quick look at what you have planned.") + '<div class="agenda-list">' + events.slice().sort(function(a,b){return a.date.localeCompare(b.date);}).map(function(e){return '<div class="agenda-item"><div class="agenda-date">' + new Date(e.date+"T12:00:00").toLocaleDateString("en-GB",{day:"2-digit",month:"short"}) + '</div><div><strong>' + esc(e.title) + '</strong><small>Scheduled revision · ' + e.date + '</small></div></div>';}).join("") + '</div></section>';
}
function dateKeySafe(d) { return dateKey(d); }
function progressPage() {
  return heading("your activity","Your progress","A clear overview of your revision activity and subject coverage.") +
    '<div class="progress-overview"><div class="card big-progress"><div class="progress-ring"><div class="progress-ring-copy"><strong>64%</strong><small>overall</small></div></div><div class="progress-details"><div class="eyebrow">steady progress</div><h2>You are building momentum.</h2><p>You have completed 24 demo papers across your subjects. Keep your sessions consistent and review your results as you go.</p><div style="margin-top:15px"><span class="status-chip done"><span class="status-dot"></span>+8% this month</span></div></div></div><div class="card card-pad"><div class="card-head"><h2>Activity summary</h2><span class="small-label">demo data</span></div><div class="info-line"><span>Completed papers</span><strong>24</strong></div><div class="info-line"><span>Practice sessions</span><strong>31</strong></div><div class="info-line"><span>Average score</span><strong>78%</strong></div><div class="info-line"><span>Scheduled papers</span><strong>' + events.length + '</strong></div></div></div>' +
    '<section class="dashboard-section"><div class="card"><div class="card-head" style="padding:18px 19px 0"><h2>Progress by subject</h2><span class="small-label">completion</span></div><div class="subject-progress-list">' + SUBJECTS.map(function(s){return '<div class="subject-progress-row"><span>' + esc(s.short||s.name) + '</span><div class="progress-track"><div class="progress-fill" style="width:' + s.progress + '%"></div></div><small>' + s.progress + '%</small></div>';}).join("") + '</div></div></section>';
}
function resourcesPage() {
  var items=[
    ["Syllabus documents","Official syllabus and assessment information.","bookOpen"],
    ["Revision notes","Subject notes and topic summaries.","file"],
    ["Formula sheets","Quick-reference formulas and definitions.","layers"],
    ["Examiner reports","Understand common examination feedback.","chart"],
    ["Topical practice","Practise individual syllabus topics.","target"],
    ["Study guides","Helpful resources for planning revision.","sparkles"]
  ];
  return heading("study library","Resources","A home for the materials that support your examination preparation.") +
    '<div class="resource-grid">' + items.map(function(item){return '<div class="card resource-card"><span class="resource-icon">' + icon(item[2]) + '</span><h3>' + item[0] + '</h3><p>' + item[1] + '</p><div style="margin-top:14px"><span class="status-chip">Structure preview</span></div></div>';}).join("") + '</div>' +
    '<div class="empty-state" style="margin-top:17px">' + icon("layers") + '<strong>Your study library starts here.</strong><p>No external resources or paper files are included in this prototype. These cards show where future content will live.</p></div>';
}
function settingsPage() {
  return heading("preferences","Settings","Make your study space feel right for you.") +
    '<div class="split-layout"><section class="card"><div class="card-head" style="padding:18px 18px 0"><h2>Appearance</h2><span class="small-label">workspace</span></div><div class="settings-list">' +
      setting("Animations","Subtle transitions and movement.",true,"animations") +
      setting("Compact paper lists","Show more papers in less space.",false,"compact") +
      setting("Personalised greeting","Use the time of day in your welcome message.",true,"greeting") +
    '</div></section><aside class="card side-info"><div class="eyebrow">account</div><h2 style="margin-bottom:6px">John Clark</h2><p class="page-subtitle">Demo student profile</p><div class="info-line"><span>Account type</span><strong>Preview</strong></div><div class="info-line"><span>Selected subjects</span><strong>8</strong></div><div class="info-line"><span>Data storage</span><strong>This browser only</strong></div><button class="btn" style="width:100%;margin-top:14px" data-action="show-toast" data-message="Account settings are not connected in this prototype">Manage account</button></aside></div>';
}
function setting(title,desc,on,id) {
  return '<div class="setting-row"><div><strong>' + title + '</strong><small>' + desc + '</small></div><button class="toggle ' + (on?'on':'') + '" data-action="toggle-setting" aria-label="Toggle ' + title + '" aria-pressed="' + on + '" data-setting="' + id + '"></button></div>';
}
function setActiveNav() {
  var r=route(),active=r.split("/")[1]||"home";
  if(active==="subject"||active==="papers"||active==="viewer"||active==="mark")active="subjects";
  document.querySelectorAll("[data-nav]").forEach(function(a){a.classList.toggle("active",a.getAttribute("data-nav")===active);});
  var names={home:"home",subjects:"subjects",subject:"subject library",papers:"paper library",viewer:"paper viewer",mark:"marking tool",calendar:"calendar",progress:"progress",resources:"resources",settings:"settings"};
  document.getElementById("topbarPage").textContent=names[route().split("/")[1]]||"workspace";
}
function render() {
  var r=route(),parts=r.split("/").filter(Boolean),view=document.getElementById("appView"),html="";
  if(parts[0]==="home"||!parts.length)html=dashboard();
  else if(parts[0]==="subjects")html=subjectsPage();
  else if(parts[0]==="subject")html=subjectPage(parts[1]||"mathematics");
  else if(parts[0]==="papers")html=papersPage(parts[1]||"mathematics",parts[2]||"2025",parts[3]||"mj");
  else if(parts[0]==="viewer"){
    var type=(location.hash.split("?")[1]||"").includes("type=ms")?"ms":"qp";
    html=viewerPage(parts[1]||"sample-paper",type);
  }
  else if(parts[0]==="mark")html=markingPage(parts[1]||"sample-paper");
  else if(parts[0]==="calendar")html=calendarPage();
  else if(parts[0]==="progress")html=progressPage();
  else if(parts[0]==="resources")html=resourcesPage();
  else if(parts[0]==="settings")html=settingsPage();
  else html=dashboard();
  view.innerHTML=html;
  setActiveNav();
  view.focus({preventScroll:true});
}
function closeMobileNav(){document.body.classList.remove("nav-open");}
function showModal(title,body) {
  document.getElementById("modalRoot").innerHTML='<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" onclick="event.stopPropagation()"><div class="modal-head"><h2>' + esc(title) + '</h2><button class="icon-button" data-action="close-modal" aria-label="Close">' + icon("close") + '</button></div>' + body + '</div></div>';
}
function closeModal(){document.getElementById("modalRoot").innerHTML="";}
function openAddEvent() {
  showModal("Schedule a study session",'<form id="eventForm"><div class="field"><label for="eventTitle">Paper or study session</label><input id="eventTitle" name="title" placeholder="e.g. Mathematics · Pure 3" required></div><div class="field"><label for="eventDate">Date</label><input type="date" id="eventDate" name="date" required value="' + dateKey(new Date()) + '"></div><div class="field"><label for="eventColor">Colour</label><select id="eventColor" name="color"><option value="">Orange</option><option value="blue">Blue</option><option value="green">Green</option></select></div><div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Add to calendar</button></div></form>');
}
document.addEventListener("click",function(e){
  var routeEl=e.target.closest("[data-route]");
  if(routeEl){e.preventDefault();go(routeEl.getAttribute("data-route"));return;}
  var navEl=e.target.closest("[data-action]");
  if(!navEl)return;
  var act=navEl.getAttribute("data-action");
  if(act==="focus-search"){document.getElementById("globalSearch").focus();}
  if(act==="show-toast")toast(navEl.getAttribute("data-message")||"This is a preview interaction.");
  if(act==="close-modal")closeModal();
  if(act==="add-event")openAddEvent();
  if(act==="prev-month"){calendarCursor.setMonth(calendarCursor.getMonth()-1);render();}
  if(act==="next-month"){calendarCursor.setMonth(calendarCursor.getMonth()+1);render();}
  if(act==="calendar-month")toast("Month view is selected.");
  if(act==="calendar-agenda")toast("Agenda view is planned for a future iteration.");
  if(act==="schedule-paper"){openAddEvent();setTimeout(function(){var i=document.getElementById("eventTitle");if(i)i.value=navEl.getAttribute("data-code");},0);}
  if(act==="toggle-setting"){navEl.classList.toggle("on");navEl.setAttribute("aria-pressed",navEl.classList.contains("on")?"true":"false");toast("Preference updated for this preview.");}
  if(act==="next-question")toast("Next question layout is ready to be connected.");
  if(act==="submit-mcq")toast("Demo marking submitted. No answer key is connected.");
  if(act==="prev-question")toast("Previous question.");
  if(act==="select-answer"){
    document.querySelectorAll(".answer-option").forEach(function(b){b.classList.toggle("selected",b===navEl);});
  }
  if(navEl.hasAttribute("data-answer")) {
    document.querySelectorAll(".answer-option").forEach(function(b){b.classList.toggle("selected",b===navEl);});
    document.querySelectorAll(".question-number").forEach(function(b){if(b.textContent==="1")b.classList.add("answered");});
  }
  if(navEl.hasAttribute("data-question")){
    document.querySelectorAll(".question-number").forEach(function(b){b.classList.toggle("active",b===navEl);});
    toast("Question " + navEl.textContent + " selected.");
  }
});
document.addEventListener("submit",function(e){
  if(e.target.id==="eventForm"){
    e.preventDefault();
    var form=new FormData(e.target);
    events.push({title:String(form.get("title")),date:String(form.get("date")),color:String(form.get("color")||"")});
    saveEvents();closeModal();render();toast("Study session added to your demo calendar.");
  }
});
document.getElementById("globalSearch").addEventListener("keydown",function(e){
  if(e.key==="Enter"){
    var q=e.target.value.trim().toLowerCase();
    var s=SUBJECTS.find(function(x){return x.name.toLowerCase().includes(q)||x.code===q||x.slug===q;});
    if(s){go("#/subject/"+s.slug);e.target.value="";return;}
    var p=DEMO_PAPERS.find(function(x){return x.code.toLowerCase().includes(q)||x.title.toLowerCase().includes(q);});
    if(p){go("#/viewer/"+p.id);e.target.value="";return;}
    toast(q?"No demo results for “"+q+"”.":"Enter a subject or paper code.");
  }
});
document.addEventListener("keydown",function(e){
  if((e.key==="/"&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName))||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k")){
    e.preventDefault();document.getElementById("globalSearch").focus();
  }
  if(e.key==="Escape"){closeModal();closeMobileNav();}
});
document.getElementById("mobileMenu").addEventListener("click",function(){document.body.classList.toggle("nav-open");});
document.getElementById("mobileScrim").addEventListener("click",closeMobileNav);
document.getElementById("quickCalendar").addEventListener("click",function(){go("#/calendar");});
document.getElementById("notifications").addEventListener("click",function(){toast("You're all caught up.");});
document.getElementById("profileButton").addEventListener("click",function(){go("#/settings");});
window.addEventListener("hashchange",render);
hydrateIcons(document);
render();