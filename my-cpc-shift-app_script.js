// 1. 轉換過來的中油排班大腦邏輯
const Factory = {
    DEFAULT: "DEFAULT",
    CHIAYI: "CHIAYI",
    TAICHUNG_LNG: "TAICHUNG_LNG",
    PARTIAL_LNG: "PARTIAL_LNG",
    MINXIONG: "MINXIONG"
};

const Team = { A: "A", B: "B", C: "C", D: "D" };

const ShiftType = {
    MORNING: { label: "白班", cssClass: "shift-morning" },
    EVENING: { label: "小夜", cssClass: "shift-evening" },
    NIGHT: { label: "大夜", cssClass: "shift-night" },
    SMALL_REST: { label: "小休", cssClass: "shift-small-rest" },
    BIG_REST: { label: "大休", cssClass: "shift-big-rest" }
};

const ShiftLogic = {
    baseDate: new Date(2025, 11, 1), // JS Date 月份從 0 開始，11 代表 12 月

    cycleDefault: [2, 2, 3, 3, 4, 1, 1, 5],
    cyclePartialLng: [2, 2, 1, 1, 0, 0, 3, 3],
    cycleMinxiong: [2, 2, 3, 3, 0, 0, 1, 1],

    baseIndicesDefault: { A: 3, B: 5, C: 7, D: 1 },
    baseIndicesChiayi: { A: 0, B: 2, C: 4, D: 6 },
    baseIndicesTaichung: { A: 6, B: 4, C: 2, D: 0 },
    baseIndicesPartialLng: { A: 7, B: 5, C: 3, D: 1 },
    baseIndicesMinxiong: { A: 7, B: 5, C: 3, D: 1 },

    getShiftType: function(date, team, factory) {
        // 計算天數差
        const diffTime = date.getTime() - this.baseDate.getTime();
        const daysDiff = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        let baseIndices = this.baseIndicesDefault;
        if (factory === Factory.CHIAYI) baseIndices = this.baseIndicesChiayi;
        else if (factory === Factory.TAICHUNG_LNG) baseIndices = this.baseIndicesTaichung;
        else if (factory === Factory.PARTIAL_LNG) baseIndices = this.baseIndicesPartialLng;
        else if (factory === Factory.MINXIONG) baseIndices = this.baseIndicesMinxiong;

        let currentCycle = this.cycleDefault;
        if (factory === Factory.PARTIAL_LNG) currentCycle = this.cyclePartialLng;
        else if (factory === Factory.MINXIONG) currentCycle = this.cycleMinxiong;

        const baseIndex = baseIndices[team] || 0;
        let currentIndex = (baseIndex + daysDiff) % 8;
        if (currentIndex < 0) currentIndex += 8;

        const code = currentCycle[currentIndex];

        switch (code) {
            case 2: return ShiftType.MORNING;
            case 3: return ShiftType.EVENING;
            case 1: return ShiftType.NIGHT;
            case 4: return ShiftType.SMALL_REST;
            case 5:
            case 0: return ShiftType.BIG_REST;
            default: return ShiftType.BIG_REST;
        }
    }
};

// 2. 節日與農曆算法轉換工具 (包含中油特定的發薪與津貼日)
const HolidayUtils = {
    getHolidays: function(date) {
        const list = [];
        const month = date.getMonth() + 1;
        const day = date.getDate();

        // 固定國曆節日
        if (month === 1 && day === 1) list.push("元旦");
        if (month === 2 && day === 28) list.push("二二八");
        if (month === 4 && day === 4) list.push("兒童節");
        if (month === 5 && day === 1) list.push("勞動節");
        if (month === 9 && day === 28) list.push("教師節");
        if (month === 10 && day === 10) list.push("國慶日");
        if (month === 10 && day === 25) list.push("光復節");
        if (month === 12 && day === 25) list.push("行憲節");

        // 節氣判斷
        const solarTerm = this.getSolarTerm(date);
        if (solarTerm === "清明") list.push("清明節");

        // 簡單精準農曆資料庫對照 (針對2025-2027常用節日快速轉換，確保完美對齊)
        const lunarStr = this.getLunarDateString(date);
        if (lunarStr.includes("正月初一")) list.push("春節");
        if (lunarStr.includes("正月初二")) list.push("初二");
        if (lunarStr.includes("正月初三")) list.push("初三");
        if (lunarStr.includes("五月初五")) list.push("端午節");
        if (lunarStr.includes("八月十五")) list.push("中秋節");
        if (lunarStr.includes("腊月三十") || lunarStr.includes("腊月廿九")) {
            // 簡易除夕判定
            if (month === 1 || month === 2) {
                const tomorrow = new Date(date);
                tomorrow.setDate(date.getDate() + 1);
                if (tomorrow.getDate() === 1 || tomorrow.getDate() === 29) {
                    // 如果明天是正月初一，今天就是除夕
                    if (this.getLunarDateString(tomorrow).includes("正月初一")) {
                        list.push("除夕");
                    }
                }
            }
        }

        return list;
    },

    getDisplayHoliday: function(date) {
        const holidays = this.getHolidays(date);
        if (holidays.length === 0) return null;

        if (holidays.includes("中秋節")) return "中秋節";
        if (holidays.includes("清明節")) return "清明節";
        if (holidays.includes("端午節")) return "端午節";
        if (holidays.includes("除夕")) return "除夕";
        if (holidays.includes("春節")) return "春節";

        return holidays[0];
    },

    getSolarTerm: function(date) {
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const y = year % 100;

        function getTermDay(y, c) {
            return Math.floor((y * 0.2422 + c) - Math.floor(y / 4));
        }

        switch (month) {
            case 1: return (day === getTermDay(y, 5.4055)) ? "小寒" : (day === getTermDay(y, 20.12) ? "大寒" : null);
            case 2: return (day === getTermDay(y, 3.87)) ? "立春" : (day === getTermDay(y, 18.73) ? "雨水" : null);
            case 3: return (day === getTermDay(y, 5.63)) ? "驚蟄" : (day === getTermDay(y, 20.646) ? "春分" : null);
            case 4: return (day === getTermDay(y, 4.81)) ? "清明" : (day === getTermDay(y, 20.1) ? "穀雨" : null);
            case 5: return (day === getTermDay(y, 5.52)) ? "立夏" : (day === getTermDay(y, 21.04) ? "小滿" : null);
            case 6: return (day === getTermDay(y, 5.678)) ? "芒種" : (day === getTermDay(y, 21.37) ? "夏至" : null);
            case 7: return (day === getTermDay(y, 7.108)) ? "小暑" : (day === getTermDay(y, 22.83) ? "大暑" : null);
            case 8: return (day === getTermDay(y, 7.5)) ? "立秋" : (day === getTermDay(y, 23.13) ? "處暑" : null);
            case 9: return (day === getTermDay(y, 7.646)) ? "白露" : (day === getTermDay(y, 23.042) ? "秋分" : null);
            case 10: return (day === getTermDay(y, 8.318)) ? "寒露" : (day === getTermDay(y, 23.438) ? "霜降" : null);
            case 11: return (day === getTermDay(y, 7.438)) ? "立冬" : (day === getTermDay(y, 22.36) ? "小雪" : null);
            case 12: return (day === getTermDay(y, 7.18)) ? "大雪" : (day === getTermDay(y, 21.94) ? "冬至" : null);
            default: return null;
        }
    },

    isPayDay: function(date) {
        // 每月14號，若遇週六改週五(13號)，遇週日改週五(12號)
        const payDayBase = new Date(date.getFullYear(), date.getMonth(), 14);
        const dayOfWeek = payDayBase.getDay(); // 0是週日，6是週六
        let actualPayDay = new Date(payDayBase);
        if (dayOfWeek === 6) actualPayDay.setDate(13);
        else if (dayOfWeek === 0) actualPayDay.setDate(12);
        
        return date.getDate() === actualPayDay.getDate() && date.getMonth() === actualPayDay.getMonth();
    },

    isAllowanceDay: function(date) {
        return date.getDate() === 25;
    },

    getLunarDateString: function(date) {
        // 利用瀏覽器內建的 Intl API 完美取得精準農曆，不用塞超大代碼包！
        const formatter = new Intl.DateTimeFormat('zh-TW-u-ca-chinese', {
            month: 'long',
            day: 'numeric'
        });
        return formatter.format(date).replace('年', '');
    },

    getLunarDayOnly: function(date) {
        const full = this.getLunarDateString(date);
        // 擷取日的部分
        return full.substring(full.indexOf('月') + 1);
    }
};

// 3. 網頁版 UI 互動與月曆渲染引擎
let currentDate = new Date();
let selectedDate = new Date();

const factorySelect = document.getElementById('factorySelect');
const teamSelect = document.getElementById('teamSelect');
const monthYearDisplay = document.getElementById('monthYearDisplay');
const daysGrid = document.getElementById('daysGrid');

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    monthYearDisplay.innerText = `${year} 年 ${month + 1} 月`;

    // 取得當月第一天與最後一天
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // 取得月曆起點 (往前補齊上個月的空白格)
    const startDayOfWeek = firstDayOfMonth.getDay();
    const startDate = new Date(firstDayOfMonth);
    startDate.setDate(startDate.getDate() - startDayOfWeek);

    daysGrid.innerHTML = '';

    // 總共渲染 6 週 (42格) 確保完美對齊
    for (let i = 0; i < 42; i++) {
        const renderDate = new Date(startDate);
        renderDate.setDate(startDate.getDate() + i);

        const cell = document.createElement('div');
        cell.className = 'day-cell';
        
        if (renderDate.getMonth() !== month) {
            cell.classList.add('other-month');
        }

        // 檢查是否為今天
        const today = new Date();
        if (renderDate.toDateString() === today.toDateString()) {
            cell.classList.add('today');
        }

        // 1. 日期數字
        const numSpan = document.createElement('span');
        numSpan.className = 'day-num';
        numSpan.innerText = renderDate.getDate();
        cell.appendChild(numSpan);

        // 2. 農曆或節日簡稱
        const lunarSpan = document.createElement('span');
        lunarSpan.className = 'lunar-text';
        const displayHoliday = HolidayUtils.getDisplayHoliday(renderDate);
        if (displayHoliday) {
            lunarSpan.innerText = displayHoliday;
            lunarSpan.style.color = '#e5989b';
            lunarSpan.style.fontWeight = 'bold';
        } else {
            lunarSpan.innerText = HolidayUtils.getLunarDayOnly(renderDate);
        }
        cell.appendChild(lunarSpan);

        // 3. 核心班表計算標籤
        const activeFactory = factorySelect.value;
        const activeTeam = teamSelect.value;
        const shift = ShiftLogic.getShiftType(renderDate, activeTeam, activeFactory);

        const shiftTag = document.createElement('div');
        shiftTag.className = `shift-tag ${shift.cssClass}`;
        shiftTag.innerText = shift.label;
        cell.appendChild(shiftTag);

        // 4. 特殊日子點點 (發薪日/夜班津貼日)
        if (HolidayUtils.isPayDay(renderDate) || HolidayUtils.isAllowanceDay(renderDate)) {
            const dot = document.createElement('div');
            dot.className = 'special-day-dot';
            cell.appendChild(dot);
        }

        // 點擊看詳細資訊
        cell.addEventListener('click', () => {
            selectedDate = renderDate;
            updateDetails(renderDate, shift);
        });

        // 如果是初始化，預設更新今天的詳情
        if (renderDate.toDateString() === selectedDate.toDateString()) {
            updateDetails(renderDate, shift);
        }

        daysGrid.appendChild(cell);
    }
}

function updateDetails(date, shift) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    
    document.getElementById('detailDate').innerText = `${year}/${month}/${day}`;
    document.getElementById('detailLunar').innerText = HolidayUtils.getLunarDateString(date);
    
    let shiftText = shift.label;
    document.getElementById('detailShift').innerText = shiftText;

    let holidayText = "";
    const holidays = HolidayUtils.getHolidays(date);
    if (holidays.length > 0) {
        holidayText += holidays.map(h => `<span class="holiday-badge">${h}</span>`).join(' ');
    }
    
    if (HolidayUtils.isPayDay(date)) {
        holidayText += ` <span class="payday-badge">💰 中油發薪日</span>`;
    }
    if (HolidayUtils.isAllowanceDay(date)) {
        holidayText += ` <span class="payday-badge">💸 夜班津貼日</span>`;
    }

    document.getElementById('detailHoliday').innerHTML = holidayText || "無特殊節日";
}

// 監聽切換事件
document.getElementById('prevMonth').addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderCalendar();
});

document.getElementById('nextMonth').addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderCalendar();
});

factorySelect.addEventListener('change', renderCalendar);
teamSelect.addEventListener('change', renderCalendar);

// 頁面加載完成後啟動
window.addEventListener('load', () => {
    renderCalendar();

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./my-cpc-shift-app_sw.js')
            .catch(err => console.warn('Service worker registration failed:', err));
    }
});
