/**
 * Capture a question's metadata, stem, options, and the user's own attempt (excluding explanations)
 * as a crisp 2x PNG and write it directly to the system clipboard for direct Ctrl+V pasting.
 *
 * Uses dynamic import('modern-screenshot') so initial page load incurs zero extra bytes,
 * and preserves browser user-gesture activation via Promise-backed ClipboardItem.
 */

function resolveCanvasBackground() {
  const rootStyle = window.getComputedStyle(document.documentElement);
  const tokenBg = rootStyle.getPropertyValue('--color-canvas').trim();
  if (tokenBg) return tokenBg;
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  if (bodyBg && bodyBg !== 'rgba(0, 0, 0, 0)' && bodyBg !== 'transparent') {
    return bodyBg;
  }
  return '#FFF6E6';
}

function syncTextareaToStaticDiv(orig, cloned) {
  const cs = window.getComputedStyle(orig);
  const mirror = document.createElement('div');
  mirror.className = 'capture-textarea-mirror';
  mirror.style.boxSizing = 'border-box';
  mirror.style.width = '100%';
  mirror.style.fontFamily = cs.fontFamily;
  mirror.style.fontSize = cs.fontSize;
  mirror.style.fontWeight = cs.fontWeight;
  mirror.style.lineHeight = cs.lineHeight;
  mirror.style.letterSpacing = cs.letterSpacing;
  mirror.style.padding = cs.padding;
  mirror.style.border = cs.border;
  mirror.style.borderRadius = cs.borderRadius;
  mirror.style.backgroundColor = cs.backgroundColor;
  mirror.style.boxShadow = cs.boxShadow;
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordBreak = 'break-word';
  mirror.style.overflowWrap = 'anywhere';

  const trimmed = orig.value.trim();
  if (trimmed.length > 0) {
    mirror.style.color = cs.color;
    mirror.style.minHeight = `${Math.max(52, Math.round(orig.getBoundingClientRect().height))}px`;
    mirror.textContent = orig.value;
  } else {
    mirror.style.color =
      window.getComputedStyle(document.documentElement).getPropertyValue('--color-text-3').trim() ||
      '#8A8478';
    mirror.style.minHeight = '44px';
    mirror.textContent = '尚未填写主观题作答内容';
  }

  cloned.replaceWith(mirror);
}

async function waitForImagesDecoded(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  if (imgs.length === 0) return;
  await Promise.all(
    imgs.map(async (img) => {
      try {
        if (!img.complete) {
          await new Promise((resolve) => {
            const done = () => resolve();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            window.setTimeout(done, 4000);
          });
        }
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => undefined);
        }
      } catch {
        // Ignore image decode errors so capture still completes
      }
    }),
  );
}

function triggerBlobDownload(blob, fileName) {
  const safeName =
    String(fileName || 'question-capture')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .slice(0, 64) || 'question-capture';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Renders the target DOM subtree (excluding `[data-capture-ignore="true"]`, revealing `[data-capture-only="true"]`)
 * into a padded 2x PNG Blob without flickering the live UI.
 */
export async function captureElementToPngBlob(sourceEl, options = {}) {
  const { domToBlob } = await import('modern-screenshot');
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const paddingPx = options.paddingPx ?? 20;
  const scale = options.scale ?? Math.min(2, Math.max(window.devicePixelRatio || 2, 2));
  const bgColor = resolveCanvasBackground();
  const rect = sourceEl.getBoundingClientRect();
  const contentWidth = Math.max(320, Math.round(rect.width));

  const stage = document.createElement('div');
  stage.className = 'capture-offscreen-stage';
  stage.setAttribute('aria-hidden', 'true');
  stage.style.position = 'fixed';
  stage.style.left = '-100000px';
  stage.style.top = '0';
  stage.style.width = `${contentWidth}px`;
  stage.style.padding = `${paddingPx}px`;
  stage.style.boxSizing = 'content-box';
  stage.style.backgroundColor = bgColor;
  stage.style.pointerEvents = 'none';
  stage.style.zIndex = '-1';

  const clone = sourceEl.cloneNode(true);
  clone.style.width = `${contentWidth}px`;
  clone.style.maxWidth = `${contentWidth}px`;
  clone.style.margin = '0';

  // Remove excluded UI controls, explanations, lock bars, and action buttons
  clone.querySelectorAll('[data-capture-ignore="true"]').forEach((node) => node.remove());

  // Prevent accidental answer reveal if user peeked before making an attempt
  clone.querySelectorAll('[data-capture-strip-correct="true"]').forEach((node) => {
    node.classList.remove('option-card--correct');
  });

  // Reveal capture-only summary elements inside the cloned tree
  clone.querySelectorAll('[data-capture-only="true"]').forEach((node) => {
    node.style.display = node.getAttribute('data-capture-display') || 'flex';
  });

  // Expand live textareas into full-height static text blocks so long answers never clip
  const nonIgnoredOrigTAs = Array.from(sourceEl.querySelectorAll('textarea')).filter(
    (ta) => !ta.closest('[data-capture-ignore="true"]'),
  );
  const clonedTAs = Array.from(clone.querySelectorAll('textarea'));
  clonedTAs.forEach((clonedTa, idx) => {
    const origTa = nonIgnoredOrigTAs[idx];
    if (origTa) {
      syncTextareaToStaticDiv(origTa, clonedTa);
    }
  });

  // Sync values of any non-ignored inputs
  const nonIgnoredOrigInputs = Array.from(sourceEl.querySelectorAll('input')).filter(
    (inp) => !inp.closest('[data-capture-ignore="true"]'),
  );
  const clonedInputs = Array.from(clone.querySelectorAll('input'));
  clonedInputs.forEach((ci, idx) => {
    const oi = nonIgnoredOrigInputs[idx];
    if (!oi) return;
    ci.setAttribute('value', oi.value);
    if (oi.type === 'checkbox' || oi.type === 'radio') {
      if (oi.checked) ci.setAttribute('checked', 'checked');
      else ci.removeAttribute('checked');
    }
  });

  stage.appendChild(clone);
  document.body.appendChild(stage);

  try {
    await waitForImagesDecoded(stage);
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));

    const stageRect = stage.getBoundingClientRect();
    const outWidth = Math.max(1, Math.ceil(stageRect.width));
    const outHeight = Math.max(1, Math.ceil(stageRect.height));

    const blob = await domToBlob(stage, {
      width: outWidth,
      height: outHeight,
      scale,
      type: 'image/png',
      backgroundColor: bgColor,
      features: {
        copyScrollbar: false,
      },
    });

    if (!blob || blob.size === 0) {
      throw new Error('截图生成为空');
    }
    return {
      blob,
      width: Math.round(outWidth * scale),
      height: Math.round(outHeight * scale),
    };
  } finally {
    if (stage.parentNode) {
      stage.parentNode.removeChild(stage);
    }
  }
}

/**
 * Captures the question area (without explanations) and writes PNG directly to the system clipboard.
 * Uses Promise-backed ClipboardItem synchronously inside the click handler to keep user-gesture activation,
 * falling back to resolved-Blob clipboard write or PNG download if clipboard write is blocked.
 */
export async function captureAndCopyQuestionImage(sourceEl, options = {}) {
  const capturePromise = captureElementToPngBlob(sourceEl, options);
  const blobPromise = capturePromise.then((res) => res.blob);

  const canClipboardWrite =
    typeof window !== 'undefined' &&
    typeof ClipboardItem !== 'undefined' &&
    Boolean(navigator.clipboard) &&
    typeof navigator.clipboard.write === 'function';

  if (canClipboardWrite) {
    try {
      const item = new ClipboardItem({ 'image/png': blobPromise });
      await navigator.clipboard.write([item]);
      const resolved = await capturePromise;
      return {
        method: 'clipboard',
        width: resolved.width,
        height: resolved.height,
        byteSize: resolved.blob.size,
      };
    } catch {
      try {
        const resolved = await capturePromise;
        const item = new ClipboardItem({ 'image/png': resolved.blob });
        await navigator.clipboard.write([item]);
        return {
          method: 'clipboard',
          width: resolved.width,
          height: resolved.height,
          byteSize: resolved.blob.size,
        };
      } catch {
        const resolved = await capturePromise;
        triggerBlobDownload(resolved.blob, options.fileName || 'question-capture');
        return {
          method: 'download',
          width: resolved.width,
          height: resolved.height,
          byteSize: resolved.blob.size,
        };
      }
    }
  }

  const resolved = await capturePromise;
  triggerBlobDownload(resolved.blob, options.fileName || 'question-capture');
  return {
    method: 'download',
    width: resolved.width,
    height: resolved.height,
    byteSize: resolved.blob.size,
  };
}
