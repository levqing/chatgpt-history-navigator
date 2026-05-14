// ==UserScript==
// @name         ChatGPT 历史提问快捷跳转（悬停稳定优化）
// @namespace    chatgpt-history-nav-hover
// @version      1.0
// @description  鼠标悬停显示历史提问导航，支持防闪烁、防重复刷新、低性能消耗。
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @match        https://gemini.google.com/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    ////////////////////////////////////////////////////////////////////
    // 配置
    ////////////////////////////////////////////////////////////////////

    const PANEL_WIDTH = 260;

    ////////////////////////////////////////////////////////////////////
    // 全局状态
    ////////////////////////////////////////////////////////////////////

    let isPanelHovering = false;
    let lastSignature = '';

    ////////////////////////////////////////////////////////////////////
    // 创建导航面板结构
    ////////////////////////////////////////////////////////////////////

    const panel = document.createElement('div');
    panel.id = 'gpt-history-panel';

    panel.innerHTML = `
        <div id="gpt-history-title">历史提问</div>
        <div id="gpt-history-list"></div>
    `;

    const compactTag = document.createElement('div');
    compactTag.id = 'gpt-history-compact-tag';
    compactTag.textContent = '历史';

    document.body.appendChild(panel);
    document.body.appendChild(compactTag);

    ////////////////////////////////////////////////////////////////////
    // 样式
    ////////////////////////////////////////////////////////////////////

    const style = document.createElement('style');

    style.textContent = `
        /* ========== 主面板 ========== */
        #gpt-history-panel {
            position: fixed;
            top: 80px;
            right: 16px;
            width: ${PANEL_WIDTH}px;
            max-height: 75vh;

            overflow-y: auto;

            background: rgba(30,30,30,0.92);
            backdrop-filter: blur(8px);

            border: 1px solid rgba(255,255,255,0.08);
            border-radius: 14px;

            z-index: 999999;

            padding: 12px;

            color: white;
            font-size: 13px;

            box-shadow: 0 8px 30px rgba(0,0,0,0.35);

            opacity: 0;
            visibility: hidden;
            pointer-events: none;

            transition:
                opacity 0.2s ease,
                visibility 0.2s ease;
        }

        #gpt-history-panel.visible {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
        }

        #gpt-history-title {
            font-weight: 700;
            margin-bottom: 10px;
            opacity: 0.9;
            user-select: none;
        }

        .gpt-history-item {
            padding: 8px 10px;
            border-radius: 10px;
            cursor: pointer;
            margin-bottom: 6px;
            line-height: 1.4;

            transition: all 0.15s ease;

            border: 1px solid transparent;

            display: flex;
            align-items: flex-start;
        }

        .gpt-history-item:hover {
            background: rgba(255,255,255,0.08);
            border-color: rgba(255,255,255,0.08);
        }

        .gpt-history-index {
            color: #999;
            margin-right: 6px;
            flex-shrink: 0;
        }

        .gpt-history-text {
            color: #f5f5f5;
            word-break: break-word;
            line-height: 1.4;
        }

        #gpt-history-panel::-webkit-scrollbar {
            width: 6px;
        }

        #gpt-history-panel::-webkit-scrollbar-thumb {
            background: rgba(255,255,255,0.18);
            border-radius: 999px;
        }

        /* ========== 简化标签 ========== */
        #gpt-history-compact-tag {
            position: fixed;
            top: 80px;
            right: 16px;

            width: 42px;
            height: 42px;

            background: rgba(30,30,30,0.75);
            backdrop-filter: blur(6px);

            border: 1px solid rgba(255,255,255,0.12);
            border-radius: 12px;

            z-index: 999998;

            display: flex;
            align-items: center;
            justify-content: center;

            color: rgba(255,255,255,0.85);
            font-size: 12px;
            font-weight: 600;

            cursor: pointer;

            box-shadow: 0 4px 12px rgba(0,0,0,0.25);

            transition:
                opacity 0.2s ease,
                visibility 0.2s ease;

            user-select: none;

            letter-spacing: 1px;
        }

        #gpt-history-compact-tag.hidden-tag {
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
        }

        #gpt-history-compact-tag:hover {
            background: rgba(40,40,40,0.8);
        }
    `;

    document.head.appendChild(style);

    ////////////////////////////////////////////////////////////////////
    // 元素引用
    ////////////////////////////////////////////////////////////////////

    const panelElement = document.getElementById('gpt-history-panel');
    const compactElement = document.getElementById('gpt-history-compact-tag');

    ////////////////////////////////////////////////////////////////////
    // 面板显示逻辑
    ////////////////////////////////////////////////////////////////////

    function showPanel() {
        if (!panelElement || !compactElement) return;

        panelElement.classList.add('visible');
        compactElement.classList.add('hidden-tag');
    }

    function hidePanel() {
        if (!panelElement || !compactElement) return;

        panelElement.classList.remove('visible');
        compactElement.classList.remove('hidden-tag');
    }

    ////////////////////////////////////////////////////////////////////
    // 悬停状态控制（防闪烁）
    ////////////////////////////////////////////////////////////////////

    compactElement.addEventListener('mouseenter', () => {
        showPanel();
    });

    compactElement.addEventListener('mouseleave', (e) => {
        const relatedTarget = e.relatedTarget;

        if (
            panelElement &&
            (relatedTarget === panelElement ||
             panelElement.contains(relatedTarget))
        ) {
            showPanel();
            return;
        }

        hidePanel();
    });

    panelElement.addEventListener('mouseenter', () => {
        isPanelHovering = true;
        showPanel();
    });

    panelElement.addEventListener('mouseleave', (e) => {
        isPanelHovering = false;

        const relatedTarget = e.relatedTarget;

        if (
            compactElement &&
            (relatedTarget === compactElement ||
             compactElement.contains(relatedTarget))
        ) {
            return;
        }

        hidePanel();
    });

    ////////////////////////////////////////////////////////////////////
    // 工具函数
    ////////////////////////////////////////////////////////////////////

    function shortText(text, len) {
        if (text.length <= len) return text;
        return text.slice(0, len) + '...';
    }

    function escapeHtml(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    ////////////////////////////////////////////////////////////////////
    // 高亮消息
    ////////////////////////////////////////////////////////////////////

    function highlight(el) {
        const old = el.style.boxShadow;

        el.style.transition = 'all 0.25s ease';
        el.style.boxShadow = '0 0 0 2px rgba(16,163,127,0.9)';

        setTimeout(() => {
            el.style.boxShadow = old;
        }, 1500);
    }

    ////////////////////////////////////////////////////////////////////
    // 构建签名（避免重复刷新）
    ////////////////////////////////////////////////////////////////////

    function buildSignature(messages) {
        return messages.map((m) => {
            return (
                m.getAttribute('data-message-id') ||
                m.innerText.slice(0, 60)
            );
        }).join('|');
    }

    ////////////////////////////////////////////////////////////////////
    // 提取问题
    ////////////////////////////////////////////////////////////////////

    function extractQuestions() {
        const userMessages = document.querySelectorAll(
            '[data-message-author-role="user"]'
        );

        const signature = buildSignature([...userMessages]);

        // 内容无变化，不刷新
        if (signature === lastSignature) {
            return;
        }

        lastSignature = signature;

        const list = document.getElementById('gpt-history-list');

        if (!list) return;

        list.innerHTML = '';

        let index = 1;

        userMessages.forEach((msg) => {

            const text = msg.innerText
                .replace(/\n/g, ' ')
                .trim();

            if (!text) return;

            const item = document.createElement('div');

            item.className = 'gpt-history-item';

            item.innerHTML = `
                <span class="gpt-history-index">${index}.</span>
                <span class="gpt-history-text">
                    ${escapeHtml(shortText(text, 40))}
                </span>
            `;

            item.onclick = (e) => {
                e.stopPropagation();

                msg.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });

                highlight(msg);
            };

            list.appendChild(item);

            index++;
        });
    }

    ////////////////////////////////////////////////////////////////////
    // MutationObserver（性能优化版）
    ////////////////////////////////////////////////////////////////////

    const observer = new MutationObserver(() => {

        // 悬停时不刷新，避免闪烁
        if (isPanelHovering) return;

        clearTimeout(window.__gpt_history_timer);

        window.__gpt_history_timer = setTimeout(() => {
            extractQuestions();
        }, 300);
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    ////////////////////////////////////////////////////////////////////
    // 初始状态
    ////////////////////////////////////////////////////////////////////

    hidePanel();

    ////////////////////////////////////////////////////////////////////
    // 初始化
    ////////////////////////////////////////////////////////////////////

    setTimeout(() => {
        extractQuestions();
    }, 1500);

})();