// localStorage 使用的鍵值，方便集中管理
const STORAGE_KEY = "studyTodoTasks";

// 取得畫面上會用到的 DOM 元素
const taskForm = document.querySelector("#task-form");
const taskTitleInput = document.querySelector("#task-title");
const taskCategorySelect = document.querySelector("#task-category");
const taskDeadlineInput = document.querySelector("#task-deadline");
const taskDeadlineTimeInput = document.querySelector("#task-deadline-time");
const taskPrioritySelect = document.querySelector("#task-priority");
const taskStatusSelect = document.querySelector("#task-status");
const taskNoteInput = document.querySelector("#task-note");

const submitTaskButton = document.querySelector("#submit-task-button");
const cancelEditButton = document.querySelector("#cancel-edit-button");
const categoryFilter = document.querySelector("#category-filter");
const statusFilter = document.querySelector("#status-filter");
const sortFilter = document.querySelector("#sort-filter");
const searchInput = document.querySelector("#search-input");

const taskListContainer = document.querySelector("#task-list");
const todayTaskListContainer = document.querySelector("#today-task-list");
const overdueTaskListContainer = document.querySelector("#overdue-task-list");

const totalTasksElement = document.querySelector("#total-tasks");
const completedTasksElement = document.querySelector("#completed-tasks");
const completionRateElement = document.querySelector("#completion-rate");
const inProgressTasksElement = document.querySelector("#in-progress-tasks");
const progressFillElement = document.querySelector("#progress-fill");

const todayDateTextElement = document.querySelector("#today-date-text");
const pendingTasksTextElement = document.querySelector("#pending-tasks-text");
const nextDeadlineTextElement = document.querySelector("#next-deadline-text");

const focusTaskTextElement = document.querySelector("#focus-task-text");
const focusTaskMetaElement = document.querySelector("#focus-task-meta");
const clearCompletedButton = document.querySelector("#clear-completed-button");
const clearAllButton = document.querySelector("#clear-all-button");
const exportButton = document.querySelector("#export-button");
const importFileInput = document.querySelector("#import-file-input");
const listSummaryTextElement = document.querySelector("#list-summary-text");

// 編輯模式時會記錄目前編輯的任務 id
let editingTaskId = null;

// 從 localStorage 讀取資料，若沒有資料則回傳空陣列
let taskItems = loadTasksFromStorage().map(normalizeTaskItem);

// 初始載入畫面
renderAllSections();

// 新增 / 編輯任務事件
taskForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const taskData = buildTaskFromForm();

    if (!taskData.title || !taskData.deadline) {
        return;
    }

    if (editingTaskId) {
        taskItems = taskItems.map((task) => {
            if (task.id === editingTaskId) {
                return { ...task, ...taskData, updatedAt: Date.now() };
            }
            return task;
        });
    } else {
        taskItems.unshift({
            id: Date.now(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
            ...taskData
        });
    }

    saveTasksToStorage();
    resetFormState();
    renderAllSections();
});

// 篩選、搜尋與排序事件
categoryFilter.addEventListener("change", renderTaskList);
statusFilter.addEventListener("change", renderTaskList);
sortFilter.addEventListener("change", renderTaskList);
searchInput.addEventListener("input", renderTaskList);

// 取消編輯
cancelEditButton.addEventListener("click", () => {
    resetFormState();
});

// 快速清除已完成任務
clearCompletedButton.addEventListener("click", () => {
    const completedTasks = taskItems.filter((task) => task.completed);

    if (completedTasks.length === 0) {
        alert("目前沒有已完成任務可清除。");
        return;
    }

    const shouldDelete = window.confirm("確定要清除所有已完成任務嗎？");
    if (!shouldDelete) {
        return;
    }

    taskItems = taskItems.filter((task) => !task.completed);
    saveTasksToStorage();
    renderAllSections();
});

// 清除全部任務
clearAllButton.addEventListener("click", () => {
    if (taskItems.length === 0) {
        alert("目前沒有任務可清除。");
        return;
    }

    const shouldDeleteAll = window.confirm("確定要清除全部任務嗎？此操作無法復原。");
    if (!shouldDeleteAll) {
        return;
    }

    taskItems = [];
    saveTasksToStorage();
    resetFormState();
    renderAllSections();
});

// 匯出資料
exportButton.addEventListener("click", () => {
    const exportData = JSON.stringify(taskItems, null, 2);
    const dataBlob = new Blob([exportData], { type: "application/json" });
    const downloadUrl = URL.createObjectURL(dataBlob);
    const tempLink = document.createElement("a");

    tempLink.href = downloadUrl;
    tempLink.download = `todo-helper-backup-${getTodayDateString()}.json`;
    tempLink.click();
    URL.revokeObjectURL(downloadUrl);
});

// 匯入資料
importFileInput.addEventListener("change", async (event) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) {
        return;
    }

    try {
        const fileContent = await selectedFile.text();
        const parsedTasks = JSON.parse(fileContent);

        if (!Array.isArray(parsedTasks)) {
            throw new Error("匯入資料格式不正確");
        }

        taskItems = parsedTasks.map(normalizeTaskItem);
        saveTasksToStorage();
        resetFormState();
        renderAllSections();
        alert("任務資料匯入成功！");
    } catch (error) {
        alert("匯入失敗，請確認 JSON 檔案格式是否正確。");
    }

    importFileInput.value = "";
});

// 使用事件委派處理完成、刪除、編輯與狀態切換按鈕
taskListContainer.addEventListener("click", (event) => {
    const targetButton = event.target.closest("button");

    if (!targetButton) {
        return;
    }

    const taskId = Number(targetButton.dataset.id);

    if (targetButton.classList.contains("complete-btn")) {
        toggleTaskCompletion(taskId);
    }

    if (targetButton.classList.contains("delete-btn")) {
        deleteTask(taskId);
    }

    if (targetButton.classList.contains("edit-btn")) {
        startEditingTask(taskId);
    }

    if (targetButton.classList.contains("status-btn")) {
        advanceTaskStatus(taskId);
    }
});

// 載入 localStorage 資料
function loadTasksFromStorage() {
    const storedTasks = localStorage.getItem(STORAGE_KEY);
    return storedTasks ? JSON.parse(storedTasks) : [];
}

// 儲存資料到 localStorage
function saveTasksToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(taskItems));
}

// 將舊資料補齊新欄位，避免舊版本資料出錯
function normalizeTaskItem(task) {
    const normalizedStatus = task.status || (task.completed ? "已完成" : "未開始");
    return {
        id: task.id,
        title: task.title || "",
        category: task.category || "生活",
        deadline: task.deadline || getTodayDateString(),
        deadlineTime: task.deadlineTime || "23:59",
        priority: task.priority || "普通",
        status: normalizedStatus,
        note: task.note || "",
        completed: normalizedStatus === "已完成" || Boolean(task.completed),
        createdAt: task.createdAt || task.id || Date.now(),
        updatedAt: task.updatedAt || task.id || Date.now()
    };
}

// 從表單建立任務資料物件
function buildTaskFromForm() {
    const selectedStatus = taskStatusSelect.value;

    return {
        title: taskTitleInput.value.trim(),
        category: taskCategorySelect.value,
        deadline: taskDeadlineInput.value,
        deadlineTime: taskDeadlineTimeInput.value,
        priority: taskPrioritySelect.value,
        status: selectedStatus,
        note: taskNoteInput.value.trim(),
        completed: selectedStatus === "已完成"
    };
}

// 統一重新渲染所有區塊
function renderAllSections() {
    renderTaskList();
    renderTodayTasks();
    renderOverdueTasks();
    renderStatistics();
    renderFocusTask();
    renderOverview();
    renderListSummary();
}

// 取得目前篩選後、排序後的任務列表
function getProcessedTasks() {
    const selectedCategory = categoryFilter.value;
    const selectedStatus = statusFilter.value;
    const selectedSort = sortFilter.value;
    const keyword = searchInput.value.trim().toLowerCase();

    const filteredTasks = taskItems.filter((task) => {
        const matchCategory = selectedCategory === "全部" || task.category === selectedCategory;
        const matchStatus = selectedStatus === "全部" || task.status === selectedStatus;
        const searchableText = [task.title, task.note].join(" ").toLowerCase();
        const matchKeyword = keyword === "" || searchableText.includes(keyword);

        return matchCategory && matchStatus && matchKeyword;
    });

    return filteredTasks.sort((firstTask, secondTask) => {
        if (selectedSort === "deadline-asc") {
            return getTaskDateTime(firstTask) - getTaskDateTime(secondTask);
        }

        if (selectedSort === "deadline-desc") {
            return getTaskDateTime(secondTask) - getTaskDateTime(firstTask);
        }

        if (selectedSort === "priority") {
            return getPriorityWeight(secondTask.priority) - getPriorityWeight(firstTask.priority);
        }

        return (secondTask.createdAt || secondTask.id) - (firstTask.createdAt || firstTask.id);
    });
}

// 根據篩選條件顯示任務卡片
function renderTaskList() {
    const processedTasks = getProcessedTasks();

    if (processedTasks.length === 0) {
        taskListContainer.className = "task-list empty-state";
        taskListContainer.textContent = "目前沒有符合條件的任務，試著調整篩選條件或新增新任務。";
        return;
    }

    taskListContainer.className = "task-list";
    taskListContainer.innerHTML = processedTasks.map(createTaskCardHtml).join("");
}

// 顯示今天到期的任務
function renderTodayTasks() {
    const todayString = getTodayDateString();
    const todayTasks = taskItems.filter((task) => task.deadline === todayString && !task.completed);

    if (todayTasks.length === 0) {
        todayTaskListContainer.className = "mini-task-list empty-state";
        todayTaskListContainer.textContent = "今天還沒有截止的任務。";
        return;
    }

    todayTaskListContainer.className = "mini-task-list";
    todayTaskListContainer.innerHTML = todayTasks
        .sort((a, b) => getTaskDateTime(a) - getTaskDateTime(b))
        .map((task) => `
            <div class="mini-card">
                <strong>${escapeHtml(task.title)}</strong>
                <p>${task.category} ・ ${formatDeadline(task)} ・ ${task.priority}</p>
            </div>
        `)
        .join("");
}

// 顯示逾期任務
function renderOverdueTasks() {
    const overdueTasks = taskItems.filter((task) => isTaskOverdue(task));

    if (overdueTasks.length === 0) {
        overdueTaskListContainer.className = "mini-task-list empty-state";
        overdueTaskListContainer.textContent = "目前沒有逾期任務，請繼續保持！";
        return;
    }

    overdueTaskListContainer.className = "mini-task-list";
    overdueTaskListContainer.innerHTML = overdueTasks
        .sort((a, b) => getTaskDateTime(a) - getTaskDateTime(b))
        .map((task) => `
            <div class="mini-card overdue-mini-card">
                <strong>${escapeHtml(task.title)}</strong>
                <p>${task.category} ・ 截止：${formatDeadline(task)}</p>
            </div>
        `)
        .join("");
}

// 顯示任務統計與完成率進度條
function renderStatistics() {
    const totalTaskCount = taskItems.length;
    const completedTaskCount = taskItems.filter((task) => task.completed).length;
    const inProgressTaskCount = taskItems.filter((task) => task.status === "進行中").length;
    const completionRate = totalTaskCount === 0
        ? 0
        : Math.round((completedTaskCount / totalTaskCount) * 100);

    totalTasksElement.textContent = totalTaskCount;
    completedTasksElement.textContent = completedTaskCount;
    completionRateElement.textContent = `${completionRate}%`;
    inProgressTasksElement.textContent = inProgressTaskCount;
    progressFillElement.style.width = `${completionRate}%`;
}

// 顯示任務焦點資訊
function renderFocusTask() {
    const activeTasks = taskItems.filter((task) => !task.completed);

    if (activeTasks.length === 0) {
        focusTaskTextElement.textContent = "目前沒有待處理任務，先新增一筆計畫吧！";
        focusTaskMetaElement.textContent = "當你建立任務後，這裡會顯示最值得優先處理的事項。";
        return;
    }

    const focusTask = [...activeTasks].sort((firstTask, secondTask) => {
        const firstScore = getPriorityWeight(firstTask.priority) * 10 - getDaysUntilDeadline(firstTask.deadline);
        const secondScore = getPriorityWeight(secondTask.priority) * 10 - getDaysUntilDeadline(secondTask.deadline);
        return secondScore - firstScore;
    })[0];

    focusTaskTextElement.textContent = `優先處理：${focusTask.title}`;
    focusTaskMetaElement.textContent = `${focusTask.category} ｜ ${focusTask.priority} ｜ 截止 ${formatDeadline(focusTask)} ｜ 狀態：${focusTask.status}`;
}

// 顯示頁首概覽資訊
function renderOverview() {
    const activeTasks = taskItems.filter((task) => !task.completed);
    const nextDeadlineTask = [...activeTasks].sort((a, b) => getTaskDateTime(a) - getTaskDateTime(b))[0];

    todayDateTextElement.textContent = new Date().toLocaleDateString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
    pendingTasksTextElement.textContent = `${activeTasks.length} 筆`;
    nextDeadlineTextElement.textContent = nextDeadlineTask
        ? `${nextDeadlineTask.title}｜${formatDeadline(nextDeadlineTask)}`
        : "尚無資料";
}

// 顯示清單摘要
function renderListSummary() {
    const totalCount = taskItems.length;
    const overdueCount = taskItems.filter((task) => isTaskOverdue(task)).length;
    const completedCount = taskItems.filter((task) => task.completed).length;

    if (totalCount === 0) {
        listSummaryTextElement.textContent = "目前尚未建立任務，可以先新增今天最重要的一件事。";
        return;
    }

    listSummaryTextElement.textContent = `目前共有 ${totalCount} 筆任務，已完成 ${completedCount} 筆，逾期 ${overdueCount} 筆。建議優先處理即將到期或尚未開始的任務。`;
}

// 切換任務完成狀態
function toggleTaskCompletion(taskId) {
    taskItems = taskItems.map((task) => {
        if (task.id === taskId) {
            const willComplete = !task.completed;
            return {
                ...task,
                completed: willComplete,
                status: willComplete ? "已完成" : "未開始",
                updatedAt: Date.now()
            };
        }
        return task;
    });

    saveTasksToStorage();
    renderAllSections();
}

// 刪除任務
function deleteTask(taskId) {
    const shouldDelete = window.confirm("確定要刪除這筆任務嗎？");
    if (!shouldDelete) {
        return;
    }

    taskItems = taskItems.filter((task) => task.id !== taskId);

    if (editingTaskId === taskId) {
        resetFormState();
    }

    saveTasksToStorage();
    renderAllSections();
}

// 進入編輯模式
function startEditingTask(taskId) {
    const taskToEdit = taskItems.find((task) => task.id === taskId);

    if (!taskToEdit) {
        return;
    }

    editingTaskId = taskId;
    taskTitleInput.value = taskToEdit.title;
    taskCategorySelect.value = taskToEdit.category;
    taskDeadlineInput.value = taskToEdit.deadline;
    taskDeadlineTimeInput.value = taskToEdit.deadlineTime;
    taskPrioritySelect.value = taskToEdit.priority;
    taskStatusSelect.value = taskToEdit.status;
    taskNoteInput.value = taskToEdit.note;

    submitTaskButton.textContent = "儲存修改";
    cancelEditButton.classList.remove("hidden");
    taskTitleInput.focus();
}

// 狀態循環切換：未開始 -> 進行中 -> 已完成
function advanceTaskStatus(taskId) {
    const statusFlow = ["未開始", "進行中", "已完成"];

    taskItems = taskItems.map((task) => {
        if (task.id !== taskId) {
            return task;
        }

        const currentIndex = statusFlow.indexOf(task.status);
        const nextStatus = statusFlow[(currentIndex + 1) % statusFlow.length];

        return {
            ...task,
            status: nextStatus,
            completed: nextStatus === "已完成",
            updatedAt: Date.now()
        };
    });

    saveTasksToStorage();
    renderAllSections();
}

// 重設表單與編輯狀態
function resetFormState() {
    editingTaskId = null;
    taskForm.reset();
    taskStatusSelect.value = "未開始";
    taskDeadlineTimeInput.value = "23:59";
    submitTaskButton.textContent = "新增任務";
    cancelEditButton.classList.add("hidden");
}

// 產生任務卡片 HTML
function createTaskCardHtml(task) {
    const overdue = isTaskOverdue(task);
    const priorityClassMap = {
        "普通": "priority-normal",
        "重要": "priority-important",
        "緊急": "priority-urgent"
    };
    const statusClassMap = {
        "未開始": "status-not-started",
        "進行中": "status-in-progress",
        "已完成": "status-completed"
    };

    return `
        <article class="task-card ${task.completed ? "completed" : ""} ${overdue ? "overdue" : ""}">
            <div class="task-top">
                <div>
                    <div class="task-title-row">
                        <h3 class="task-title">${escapeHtml(task.title)}</h3>
                        <div class="badge-group">
                            <span class="badge category">${task.category}</span>
                            <span class="badge ${priorityClassMap[task.priority]}">${task.priority}</span>
                            <span class="badge ${statusClassMap[task.status]}">${task.status}</span>
                            ${overdue ? '<span class="badge status-overdue">已逾期</span>' : ""}
                        </div>
                    </div>
                    <div class="task-meta">
                        <span>截止時間：${formatDeadline(task)}</span>
                        <span>更新時間：${formatDateTime(task.updatedAt)}</span>
                    </div>
                </div>
            </div>

            <p class="task-note">${task.note ? escapeHtml(task.note) : "沒有備註內容。"}</p>
            <p class="countdown-text">${getCountdownText(task)}</p>
            <div class="task-actions">
                <button class="action-btn complete-btn" data-id="${task.id}">${task.completed ? "取消完成" : "標記完成"}</button>
                <button class="action-btn status-btn" data-id="${task.id}">切換狀態</button>
                <button class="action-btn edit-btn" data-id="${task.id}">編輯</button>
                <button class="action-btn delete-btn" data-id="${task.id}">刪除任務</button>
            </div>
        </article>
    `;
}

// 判斷任務是否逾期：日期早於今天且尚未完成
function isTaskOverdue(task) {
    return !task.completed && getTaskDateTime(task) < new Date();
}

// 將日期字串格式化成較容易閱讀的樣式
function formatDate(dateString) {
    const date = new Date(`${dateString}T00:00:00`);
    return date.toLocaleDateString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
}

// 顯示完整截止日期與時間
function formatDeadline(task) {
    const date = getTaskDateTime(task);
    return date.toLocaleString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// 顯示日期時間
function formatDateTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// 取得今天的 YYYY-MM-DD 字串，方便和 input[type="date"] 的值比較
function getTodayDateString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// 計算距離截止日還有幾天
function getDaysUntilDeadline(dateString) {
    const today = new Date();
    const deadlineDate = new Date(`${dateString}T23:59:00`);
    const millisecondsPerDay = 1000 * 60 * 60 * 24;
    return Math.round((deadlineDate - today) / millisecondsPerDay);
}

// 取得任務的完整截止時間 Date 物件
function getTaskDateTime(task) {
    return new Date(`${task.deadline}T${task.deadlineTime || "23:59"}:00`);
}

// 取得倒數文字
function getCountdownText(task) {
    if (task.completed) {
        return "此任務已完成。";
    }

    const now = new Date();
    const deadlineTime = getTaskDateTime(task);
    const difference = deadlineTime - now;

    if (difference < 0) {
        const overdueMinutes = Math.floor(Math.abs(difference) / (1000 * 60));
        if (overdueMinutes < 60) {
            return `已逾期 ${overdueMinutes} 分鐘`;
        }

        const overdueHours = Math.floor(overdueMinutes / 60);
        if (overdueHours < 24) {
            return `已逾期 ${overdueHours} 小時`;
        }

        return `已逾期 ${Math.floor(overdueHours / 24)} 天`;
    }

    const totalMinutes = Math.floor(difference / (1000 * 60));
    if (totalMinutes < 60) {
        return `距離截止還有 ${totalMinutes} 分鐘`;
    }

    const totalHours = Math.floor(totalMinutes / 60);
    if (totalHours < 24) {
        return `距離截止還有 ${totalHours} 小時`;
    }

    return `距離截止還有 ${Math.floor(totalHours / 24)} 天`;
}

// 將重要程度轉換成排序權重
function getPriorityWeight(priority) {
    const priorityMap = {
        "普通": 1,
        "重要": 2,
        "緊急": 3
    };

    return priorityMap[priority] || 0;
}

// 避免使用者輸入的文字直接插入 HTML 造成問題
function escapeHtml(text) {
    const textContainer = document.createElement("div");
    textContainer.textContent = text;
    return textContainer.innerHTML;
}