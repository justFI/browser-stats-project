// 浏览器市场份额数据（来源：StatCounter Global Stats，2025 年 6 月）
const browserData = [
    { name: 'Chrome', share: 64.8, developer: 'Google', logo: 'https://placehold.co/60x60/4285F4/ffffff?text=C', color: 'from-blue-500 to-blue-700' },
    { name: 'Safari', share: 18.6, developer: 'Apple', logo: 'https://placehold.co/60x60/1DA1F2/ffffff?text=S', color: 'from-sky-500 to-sky-700' },
    { name: 'Edge', share: 5.4, developer: 'Microsoft', logo: 'https://placehold.co/60x60/0078D4/ffffff?text=E', color: 'from-teal-500 to-teal-700' },
    { name: 'Firefox', share: 2.8, developer: 'Mozilla', logo: 'https://placehold.co/60x60/FF7139/ffffff?text=F', color: 'from-orange-500 to-orange-700' },
    { name: 'Samsung Internet', share: 2.6, developer: 'Samsung', logo: 'https://placehold.co/60x60/663399/ffffff?text=SI', color: 'from-purple-500 to-purple-700' },
    { name: 'Opera', share: 2.2, developer: 'Opera Software', logo: 'https://placehold.co/60x60/CC0F16/ffffff?text=O', color: 'from-red-500 to-red-700' }
];

const CHART_COLORS = ['#4285F4', '#0EA5E9', '#0078D4', '#F97316', '#9333EA', '#EF4444', '#94A3B8'];

// 转义 HTML，避免 AI 返回内容被当作标签执行
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
}

// 纯文本渲染：转义后保留换行和简单的 **加粗**
function renderText(text) {
    return escapeHtml(text)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\r?\n/g, '<br>');
}

function dataSummary() {
    return browserData.map((b) => `${b.name} ${b.share}%`).join(', ');
}

// 统一的 Gemini 调用：超时控制、错误信息提取、响应解析
async function askGemini(prompt, { timeoutMs = 45000 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
            signal: controller.signal
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(result.error || `请求失败（状态码 ${response.status}）`);
        }
        const parts = result?.candidates?.[0]?.content?.parts;
        const text = Array.isArray(parts)
            ? parts.map((part) => part?.text || '').join('').trim()
            : '';
        if (!text) throw new Error('AI 没有返回有效内容，请稍后重试。');
        return text;
    } catch (error) {
        if (error.name === 'AbortError') throw new Error('请求超时，请稍后重试。');
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

function setBusy({ button, loader, label, loadingText, idleText, busy }) {
    button.disabled = busy;
    loader.classList.toggle('hidden', !busy);
    if (label) label.textContent = busy ? loadingText : idleText;
}

document.addEventListener('DOMContentLoaded', () => {
    const statsContainer = document.getElementById('browser-stats');
    const tableBody = document.getElementById('browser-table-body');

    // 动态生成图表和表格
    browserData.forEach((browser, index) => {
        const statItem = document.createElement('div');
        statItem.className = 'browser-item';
        statItem.innerHTML = `
            <div class="flex items-center justify-between mb-2">
                <div class="flex items-center space-x-3">
                    <img src="${escapeHtml(browser.logo)}" alt="${escapeHtml(browser.name)} Logo" class="w-8 h-8 rounded-full shadow-sm" loading="lazy">
                    <span class="font-semibold text-lg text-gray-900">${escapeHtml(browser.name)}</span>
                </div>
                <span class="text-gray-800 font-bold text-lg">${browser.share}%</span>
            </div>
            <div class="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                <div class="bg-gradient-to-r ${browser.color} h-full rounded-full chart-bar-animation" style="width: ${browser.share}%;"></div>
            </div>
        `;
        statsContainer.appendChild(statItem);

        const tableRow = document.createElement('tr');
        tableRow.className = 'hover:bg-gray-100 transition-colors duration-200';
        tableRow.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap font-medium text-gray-900">${index + 1}</td>
            <td class="px-6 py-4 whitespace-nowrap flex items-center space-x-3">
                <img src="${escapeHtml(browser.logo)}" alt="${escapeHtml(browser.name)} Logo" class="w-7 h-7 rounded-full" loading="lazy">
                <span>${escapeHtml(browser.name)}</span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-gray-700">${browser.share}%</td>
            <td class="px-6 py-4 whitespace-nowrap text-gray-700">${escapeHtml(browser.developer)}</td>
        `;
        tableBody.appendChild(tableRow);
    });

    initCharts();
    initComparisonOptions();

    if (window.lucide) {
        lucide.createIcons();
    }

    // 市场分析
    const analyzeBtn = document.getElementById('analyzeBtn');
    const analysisResult = document.getElementById('analysis-result');
    const loader = document.getElementById('loader');
    const btnText = document.getElementById('btn-text');
    const initialPromptText = document.querySelector('#analysis-content p');

    analyzeBtn.addEventListener('click', async () => {
        setBusy({ button: analyzeBtn, loader, label: btnText, loadingText: '分析中...', idleText: '生成分析报告', busy: true });
        analysisResult.classList.add('hidden');
        if (initialPromptText) initialPromptText.classList.add('hidden');

        try {
            const prompt = `请根据以下全球浏览器市场份额数据，为普通用户生成一段大约100-150字的简短市场分析。请用友好、易于理解的语言，指出1-2个最主要的市场趋势或现象。数据如下：${dataSummary()}。`;
            const text = await askGemini(prompt);
            analysisResult.innerHTML = renderText(text);
        } catch (error) {
            analysisResult.innerHTML = `<p class="text-red-600">分析暂时不可用，请稍后重试。</p><small class="text-red-500">${escapeHtml(error.message)}</small>`;
        } finally {
            analysisResult.classList.remove('hidden');
            setBusy({ button: analyzeBtn, loader, label: btnText, loadingText: '分析中...', idleText: '生成分析报告', busy: false });
        }
    });

    // 未来趋势预测
    const predictBtn = document.getElementById('predictBtn');
    const predictionResult = document.getElementById('prediction-result');
    const predictLoader = document.getElementById('predict-loader');
    const predictBtnText = document.getElementById('predict-btn-text');
    const initialPredictionText = document.querySelector('#prediction-content p');

    predictBtn.addEventListener('click', async () => {
        setBusy({ button: predictBtn, loader: predictLoader, label: predictBtnText, loadingText: '预测中...', idleText: '重新预测趋势', busy: true });
        predictionResult.classList.add('hidden');
        if (initialPredictionText) initialPredictionText.classList.add('hidden');

        try {
            const prompt = `根据以下全球浏览器市场份额数据：${dataSummary()}，请预测未来1-3年内浏览器市场可能出现的趋势、潜在的挑战或机遇，并简要说明原因。请用友好、易于理解的语言，字数在150-200字之间。`;
            const text = await askGemini(prompt);
            predictionResult.innerHTML = renderText(text);
        } catch (error) {
            predictionResult.innerHTML = `<p class="text-red-600">预测暂时不可用，请稍后重试。</p><small class="text-red-500">${escapeHtml(error.message)}</small>`;
        } finally {
            predictionResult.classList.remove('hidden');
            setBusy({ button: predictBtn, loader: predictLoader, label: predictBtnText, loadingText: '预测中...', idleText: '重新预测趋势', busy: false });
        }
    });

    // AI 浏览器对比
    const compareBtn = document.getElementById('compareBtn');
    const comparisonResult = document.getElementById('comparison-result');
    const compareLoader = document.getElementById('compare-loader');
    const compareBtnText = document.getElementById('compare-btn-text');

    compareBtn.addEventListener('click', async () => {
        const browserA = document.getElementById('browserA').value;
        const browserB = document.getElementById('browserB').value;

        if (browserA === browserB) {
            alert('请选择两个不同的浏览器进行对比。');
            return;
        }

        setBusy({ button: compareBtn, loader: compareLoader, label: compareBtnText, loadingText: '对比分析中...', idleText: '开始对比分析', busy: true });
        comparisonResult.classList.add('hidden');

        const prompt = `请详细比较 ${browserA} 和 ${browserB} 这两款浏览器。从用户体验、性能、隐私安全、扩展生态等方面进行对比，并指出它们各自的优缺点。最后给出适合什么样的人群使用的建议。字数控制在200-300字左右。`;

        try {
            const text = await askGemini(prompt);
            comparisonResult.innerHTML = renderText(text);
        } catch (error) {
            comparisonResult.innerHTML = `<p class="text-red-600">对比暂时不可用，请稍后重试。</p><small class="text-red-500">${escapeHtml(error.message)}</small>`;
        } finally {
            comparisonResult.classList.remove('hidden');
            setBusy({ button: compareBtn, loader: compareLoader, label: compareBtnText, loadingText: '对比分析中...', idleText: '开始对比分析', busy: false });
        }
    });
});

function initCharts() {
    // 饼图：补上「其他」让占比合计为 100%
    const totalShare = browserData.reduce((sum, b) => sum + b.share, 0);
    const others = Math.max(0, Number((100 - totalShare).toFixed(1)));
    const pieLabels = browserData.map((b) => b.name);
    const pieData = browserData.map((b) => b.share);
    if (others > 0) {
        pieLabels.push('其他');
        pieData.push(others);
    }

    const pieCtx = document.getElementById('sharePieChart').getContext('2d');
    new Chart(pieCtx, {
        type: 'doughnut',
        data: {
            labels: pieLabels,
            datasets: [{
                data: pieData,
                backgroundColor: CHART_COLORS,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '60%',
            plugins: {
                legend: {
                    position: window.innerWidth < 640 ? 'bottom' : 'right',
                    labels: { font: { family: 'Inter' }, boxWidth: 12 }
                },
                tooltip: {
                    callbacks: {
                        label: (item) => ` ${item.label}: ${item.parsed}%`
                    }
                }
            }
        }
    });

    // 折线图（示例数据）
    const lineCtx = document.getElementById('trendLineChart').getContext('2d');
    const months = ['1月', '2月', '3月', '4月', '5月', '6月'];
    const chromeData = [64.0, 64.2, 64.5, 64.1, 64.6, 64.8];
    const safariData = [18.8, 18.7, 18.5, 18.6, 18.5, 18.6];
    const edgeData = [5.0, 5.1, 5.2, 5.3, 5.3, 5.4];

    new Chart(lineCtx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [
                { label: 'Chrome', data: chromeData, borderColor: '#4285F4', backgroundColor: '#4285F4', tension: 0.3, fill: false, pointRadius: 3 },
                { label: 'Safari', data: safariData, borderColor: '#0EA5E9', backgroundColor: '#0EA5E9', tension: 0.3, fill: false, pointRadius: 3 },
                { label: 'Edge', data: edgeData, borderColor: '#0078D4', backgroundColor: '#0078D4', tension: 0.3, fill: false, pointRadius: 3 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom' },
                tooltip: {
                    callbacks: {
                        label: (item) => ` ${item.dataset.label}: ${item.parsed.y}%`
                    }
                }
            },
            scales: {
                y: { beginAtZero: false, min: 0, ticks: { callback: (v) => `${v}%` } }
            }
        }
    });
}

function initComparisonOptions() {
    const browserA = document.getElementById('browserA');
    const browserB = document.getElementById('browserB');

    browserData.forEach((browser) => {
        const optionA = document.createElement('option');
        optionA.value = browser.name;
        optionA.textContent = browser.name;
        browserA.appendChild(optionA);

        const optionB = document.createElement('option');
        optionB.value = browser.name;
        optionB.textContent = browser.name;
        browserB.appendChild(optionB);
    });

    browserA.value = 'Chrome';
    browserB.value = 'Safari';
}
