let allCoursesData = []; // 授業データ
let availableYears = []; // 年

const TERM_MAPPING = { // 通年、セメスター、クォーターの対応付け
    "春1": ["春１期", "春", "通年", "未確定"],
    "春2": ["春２期", "春", "通年", "未確定"],
    "秋1": ["秋１期", "秋", "通年", "未確定"],
    "秋2": ["秋２期", "秋", "通年", "未確定"]
};

function getInitialTerm(){ // 現在のクォーターを取得
    const month = new Date().getMonth() + 1;
    if(month >= 4 && month <= 5) return "春1"; // 4～5月
    if(month >= 6 && month <= 9) return "春2"; // 6～9月
    if(month >= 10 && month <= 11) return "秋1"; // 10～11月
    return "秋2"; // 12～3月
}

let currentFilter = { // 初期フィルター
    year: "",
    term: getInitialTerm() 
}

function fetchCourses(){ // SakaiのポータルAPIを叩いてサイト一覧を取得する
    const baseUrl = window.location.origin; // ドメインを取得
    const targetUrl = `${baseUrl}/direct/site.json?_limit=1000`; // アクセス先

    fetch(targetUrl)
        .then(response => {
            if(!response.ok) { // ステータスコードが200(成功)でなければエラー扱い
                throw new error("HTTPエラー: " + response.status);
            }
            return response.json(); // jsonとして解析
        })
        .then(data => {
            if(data.site_collection) {
                allCoursesData = data.site_collection;
                updateAvailableYears();
                if(availableYears.length > 0){
                    initUI();
                }
            }
        })
        .catch(error => console.error("授業リストの取得に失敗:", error));
}

function parseCourseInfo(title) { // 授業の解析
    const regex = /(.*)[\(（](\d{4})年度\s*(.+?)\s*[\/／]\s*(.+?)\s*[\)）]\s*$/;
    const match = title.match(regex);

    if(!match) return null;

    const courseName = match[0];
    const year = match[2];
    const term = match[3];
    const scheduleRaw = match[4];

    const schedules = [];
    const parts = scheduleRaw.split(/[,.]/);

    parts.forEach(part => {
        const dayMatch = part.match(/([月火水木金土])/);
        const periodMatch = part.match(/([0-9０-９]+)/);
        if(dayMatch && periodMatch){
            const periodNum = parseInt(periodMatch[1].replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)));
            schedules.push({day: dayMatch[1], period: periodNum});
        } else if(scheduleRaw.includes("その他")){
            schedules.push({ day: "others", period: 0 });
        }
    });

    return { title: courseName, year: year, term: term, schedules: schedules};
}

function updateAvailableYears() { // 年度リスト作成
    const yearSet = new Set();
    allCoursesData.forEach(site => {
        const info = parseCourseInfo(site.title);
        if(info)yearSet.add(info.year);
    });

    availableYears = Array.from(yearSet).sort();
    if(availableYears.length > 0){
        currentFilter.year = availableYears[availableYears.length - 1];
    }
}


function getColor(siteId) { //comfortable sakaiからの色の取得
    const navLink = document.querySelector(`#topnav a[href*="${siteId}"]`);
    
    if (navLink) {
        const computed = window.getComputedStyle(navLink);
        const bg = computed.backgroundColor;


        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && bg !== 'rgb(255, 255, 255)') {
            return bg;
        }
    }
    return null;
}

function initUI() { // UI作成
    const setPanelStylesNormal = () => {
        Object.assign(panel.style, {
            position: "absolute", 
            width: "100vw",
            marginLeft: "calc(50% - 50vw)",
            marginRight: "calc(50% - 50vw)",
            backgroundColor: "white",
            padding: "5px 40px 10px 40px",
            boxSizing: "border-box",
            fontFamily: "sans-serif",
            position: "relative",
            zIndex: "1",
            height: "auto",
            display: "block"
        });
    };

    const oldPanel = document.getElementById("sakai-extension-panel");
    if (oldPanel) oldPanel.remove();

    const targetArea = document.getElementById("topnav");

    const panel = document.createElement("div");
    panel.id = "sakai-extension-panel";

    // パネル全体のスタイル
    Object.assign(panel.style, {
        width: "100vw",
        marginLeft: "calc(50% - 50vw)",
        marginRight: "calc(50% - 50vw)",
        backgroundColor: "white",
        padding: "5px 40px 10px 40px",
        boxSizing: "border-box",
        fontFamily: "sans-serif",
        position: "relative",
        zIndex: "1"
    });

    // ヘッダー
    const header = document.createElement("div");
    Object.assign(header.style, {
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr", // 左・中央・右 の3分割
        alignItems: "center",
        marginBottom: "5px",
        borderBottom: "1px solid #eee",
        paddingBottom: "5px"
    });
    
    // 左側の空白
    const lspacer = document.createElement("div");
    header.appendChild(lspacer);
    
    panel.appendChild(header);

    const controls = document.createElement("div");
    controls.style.display = "flex";
    controls.style.alignItems = "center";
    controls.style.gap = "20px";

    // 年度選択
    if (availableYears.length > 0) {
        const yearSelect = document.createElement("select");

        yearSelect.style.padding = "6px 30px";
        yearSelect.style.fontSize = "16px";
        yearSelect.style.borderRadius = "6px";
        yearSelect.style.border = "1px solid #ccc";
        yearSelect.style.cursor = "pointer";
        yearSelect.style.backgroundColor = "#fff";
        yearSelect.style.colorScheme = "light";

        availableYears.forEach(y => {
            const opt = document.createElement("option");
            opt.value = y;
            opt.innerText = y + "年度";
            if (y === currentFilter.year) opt.selected = true;
            yearSelect.appendChild(opt);
        });
        yearSelect.onchange = (e) => {
            currentFilter.year = e.target.value;
            renderTable(tableContainer, termContainer);
        };
        controls.appendChild(yearSelect);
    }

    // 学期ボタン
    const termContainer = document.createElement("div");
    termContainer.style.display = "flex";
    termContainer.style.gap = "10px"; 

    Object.keys(TERM_MAPPING).forEach(termKey => {
        const btn = document.createElement("button");
        btn.innerText = termKey;
        btn.dataset.value = termKey;
        

        btn.style.fontSize = "16px";
        btn.style.fontWeight = "bold";
        btn.style.padding = "6px 20px";
        btn.style.cursor = "pointer";
        btn.style.border = "1px solid #ccc";
        btn.style.borderRadius = "6px";
        btn.style.transition = "all 0.2s";

        btn.onclick = () => {
            currentFilter.term = termKey;
            renderTable(tableContainer, termContainer);
        };
        termContainer.appendChild(btn);
    });
    controls.appendChild(termContainer);
    header.appendChild(controls);

    // お気に入りサイト一覧へ行くボタン
    const switchContainer = document.createElement("div");
    switchContainer.style.textAlign = "right";

    const toFavoriteBtn = document.createElement("button");
    toFavoriteBtn.innerText = "お気に入りサイト一覧";
    Object.assign(toFavoriteBtn.style, {
        padding: "8px 16px",
        fontSize: "13px",
        backgroundColor: "#fff",
        color: "#555",
        border: "1px solid #aaa",
        borderRadius: "20px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "5px",
        marginLeft: "auto" // 右寄せ
    });
    
    toFavoriteBtn.onmouseover = () => { toFavoriteBtn.style.backgroundColor = "#f0f0f0"; };
    toFavoriteBtn.onmouseout = () => { toFavoriteBtn.style.backgroundColor = "#fff"; };

    switchContainer.appendChild(toFavoriteBtn);
    header.appendChild(switchContainer);

    panel.appendChild(header);

    // 時間割へ行くボタン
    const ttBtnContainer = document.createElement("div");
    ttBtnContainer.style.textAlign = "right";

    const ttBtn = document.createElement("button");
    ttBtn.innerText = "時間割";
    Object.assign(ttBtn.style, {
        padding: "8px 16px",
        fontSize: "13px",
        backgroundColor: "#fff",
        color: "#555",
        border: "1px solid #aaa",
        borderRadius: "20px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "5px",
        marginLeft: "auto" // 右寄せ
    });
    
    ttBtn.onmouseover = () => { ttBtn.style.backgroundColor = "#f0f0f0"; };
    ttBtn.onmouseout = () => { ttBtn.style.backgroundColor = "#fff"; };

    ttBtnContainer.appendChild(ttBtn);
    targetArea.parentNode.insertBefore(ttBtnContainer, targetArea.nextSibling);
    

    // テーブル表示エリア
    const tableContainer = document.createElement("div");
    tableContainer.id = "timetable-container"; // 切り替え用にID付与
    panel.appendChild(tableContainer);

    renderTable(tableContainer, termContainer);


    //切り替え

    let isTimeTableMode = true;

    // 時間割へ
    ttBtn.onclick = () => {
        isTimeTableMode = !isTimeTableMode;
        setPanelStylesNormal();

        controls.style.display = "flex";
        tableContainer.style.display = "block";
        header.style.borderBottom = "1px solid #eee";
        header.style.marginBottom = "5px";

        toFavoriteBtn.style.position = "static";
        toFavoriteBtn.style.backgroundColor = "#fff";
        toFavoriteBtn.style.border = "1px solid #aaa";

        ttBtnContainer.style.display = "none";
        
        if (targetArea) {
            targetArea.style.display = "none";
            targetArea.style.setProperty("display", "none", "important");
        }
    };

    // お気に入りサイト一覧へ
    toFavoriteBtn.onclick = () => {
        isTimeTableMode = !isTimeTableMode;

        panel.style.display = "none";
        controls.style.display = "none";
        tableContainer.style.display = "none"

        if (targetArea) {
            targetArea.style.removeProperty("display");
            targetArea.style.display = ""; 
            ttBtnContainer.style.display = "";

            window.dispatchEvent(new Event('resize'));
        }
    };

    // 挿入処理
        if (targetArea) {
        targetArea.style.display = "none";
        targetArea.style.setProperty("display", "none", "important"); // 強制的に消す
        ttBtnContainer.style.display = "none";

        targetArea.parentNode.insertBefore(panel, targetArea.nextSibling);

        let reloadTimer;

        const observer = new MutationObserver((mutations) => {
            clearTimeout(reloadTimer);
            reloadTimer = setTimeout(() => {
                if (isTimeTableMode) {
                    renderTable(tableContainer, termContainer);
                }
            }, 200);
        });

        observer.observe(targetArea, {
            attributes: true,
            attributeFilter: ["style", "class"],
            childList: true,
            subtree: true 
        });

        setTimeout(() => { if (isTimeTableMode) renderTable(tableContainer, termContainer); }, 500);
        setTimeout(() => { if (isTimeTableMode) renderTable(tableContainer, termContainer); }, 1500);
        setTimeout(() => { if (isTimeTableMode) renderTable(tableContainer, termContainer); }, 3000);
        
    } else { // 予備
        const mainContent = document.getElementById("content");
        if (mainContent) {
            mainContent.insertBefore(panel, mainContent.firstChild);
        } else {
            document.body.insertBefore(panel, document.body.firstChild);
        }
    } 
}

function renderTable(container, btnContainer) { // テーブル描画
    // ボタンのアクティブ表示
    Array.from(btnContainer.children).forEach(btn => {
        const isActive = btn.dataset.value === currentFilter.term;
        btn.style.backgroundColor = isActive ? "#007bff" : "#fff";
        btn.style.color = isActive ? "#fff" : "#333";
        btn.style.fontWeight = isActive ? "bold" : "normal";
    });

    container.innerHTML = "";

    const urlMatch = window.location.href.match(/\/portal\/site\/([^\/?#]+)/); // 開いているサイトの取得
    const currentSiteId = urlMatch ? urlMatch[1] : "";
    
    const table = document.createElement("table");
    table.style.width = "100%";
    table.style.borderCollapse = "collapse";
    table.style.fontSize = "12px";

    const trHead = document.createElement("tr");
    ["限", "月", "火", "水", "木", "金", "土"].forEach(d => {
        const th = document.createElement("th");
        th.innerText = d;
        th.style.textAlign = "center";
        th.style.border = "1px solid #ccc";
        th.style.background = "#eee";
        th.style.width = d === "限" ? "2vw" : "15vw";
        trHead.appendChild(th);
    });
    table.appendChild(trHead);

    for (let p = 1; p <= 6; p++) {
        const tr = document.createElement("tr");
        const tdPeriod = document.createElement("td");
        tdPeriod.innerText = p;
        tdPeriod.style.fontSize = "medium";
        tdPeriod.style.border = "1px solid #ccc";
        tdPeriod.style.textAlign = "center";
        tdPeriod.style.background = "#fafafa";
        tr.appendChild(tdPeriod);

        ["月", "火", "水", "木", "金", "土"].forEach(d => {
            const td = document.createElement("td");
            td.id = `cell-${d}-${p}`;
            td.style.border = "1px solid #ccc";
            td.style.verticalAlign = "top";
            td.style.flexWrap = "wrap";
            td.style.justifyContent = "flex-start";
            td.style.alignContent = "flex-start";
            td.style.minHeight = "50px";
            td.style.height = "auto";
            td.style.padding = "2px";
            
            tr.appendChild(td);
        });
        table.appendChild(tr);
    }

    const otherClasstr = document.createElement("tr");
    const otherClassText = document.createElement("td");
    otherClassText.innerText = "他";
    otherClassText.style.fontSize = "medium";
    otherClassText.style.border = "1px solid #ccc";
    otherClassText.style.textAlign = "center";
    otherClassText.style.background = "#fafafa";
    otherClasstr.appendChild(otherClassText);

    const otherClasstd = document.createElement("td");
    otherClasstd.colSpan = "6";
    otherClasstd.style.border = "1px solid #ccc";
    otherClasstd.style.padding = "0";
    otherClasstd.style.height = "auto";

    const otherWrapper = document.createElement("div");
    
    otherWrapper.id = "cell-others-0"; 
    otherWrapper.style.display = "flex";
    otherWrapper.style.flexWrap = "wrap";
    otherWrapper.style.justifyContent = "flex-start";
    otherWrapper.style.alignContent = "flex-start";
    otherWrapper.style.gap = "0.8vw";
    otherWrapper.style.width = "100%";
    otherWrapper.style.minHeight = "50px";
    otherWrapper.style.boxSizing = "border-box";
    
    otherClasstd.appendChild(otherWrapper);
    otherClasstr.appendChild(otherClasstd);
    table.appendChild(otherClasstr);

    let count = 0;
    allCoursesData.forEach(site => {
        const info = parseCourseInfo(site.title);
        if (!info) return;
        if (info.year !== currentFilter.year) return;

        const validTerms = TERM_MAPPING[currentFilter.term]; 
        if (!validTerms.includes(info.term)) return;

        count++;
        info.schedules.forEach(sch => {
            const cell = table.querySelector(`#cell-${sch.day}-${sch.period}`);
            if (cell) {
                const div = document.createElement("div");
                div.innerText = info.title;
                div.title = site.title;
                div.style.flex = "0 0 auto";
                div.style.width = "15vw";

                const customColor = getColor(site.id);

                if (customColor) {
                    div.style.backgroundColor = customColor;
                    div.style.color = "#333";
                    div.style.borderLeft = "4px solid rgba(0,0,0,0.15)";
                } else {
                    div.style.backgroundColor = "#e6f7ff";
                    div.style.color = "#0050b3";
                    div.style.borderLeft = "4px solid #1890ff";
                }
                
                div.style.borderRadius = "3px";
                div.style.marginBottom = "2px";
                div.style.padding = "4px";
                div.style.cursor = "pointer";

                if (site.id === currentSiteId) {
                    div.style.fontWeight = "bold";
                    div.style.borderLeft = "4px solid #003a8c"; 
                }

                div.onclick = () => { 
                    const portalUrl = `${window.location.origin}/portal/site/${site.id}`;
                    window.location.href = portalUrl; 
                };

                cell.appendChild(div);
            }
        });
    });

    if (count === 0) {
        container.innerHTML = `<div style='padding:10px; color:#888;'>${currentFilter.year}年度 ${currentFilter.term} の授業はありません</div>`;
    } else {
        container.appendChild(table);
    }
}

console.log("Boot up Tact-formatter for Firefox")
fetchCourses();