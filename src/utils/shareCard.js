import { formatFullDateTime, getCategoryLabel } from './format.js';

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    let tail = current;
    if (words.join(' ').length > [...lines, current].join(' ').length) {
      while (tail.length > 4 && ctx.measureText(`${tail}…`).width > maxWidth) {
        tail = tail.slice(0, -1);
      }
      tail = `${tail.trim()}…`;
    }
    lines.push(tail);
  }
  return lines;
}

export async function generateNewsCardBlob(article) {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Newsprint background
  ctx.fillStyle = '#F6F4EE';
  ctx.fillRect(0, 0, width, height);

  // Outer editorial border
  ctx.strokeStyle = '#DDD6C8';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Top crimson stripe
  ctx.fillStyle = '#C81E1E';
  ctx.fillRect(42, 42, width - 84, 14);

  // Masthead
  ctx.fillStyle = '#C81E1E';
  ctx.fillRect(88, 108, 66, 66);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(100, 143);
  ctx.lineTo(111, 143);
  ctx.lineTo(119, 124);
  ctx.lineTo(128, 159);
  ctx.lineTo(136, 143);
  ctx.lineTo(145, 143);
  ctx.stroke();

  ctx.fillStyle = '#111317';
  ctx.font = '700 54px Georgia, "Times New Roman", serif';
  ctx.fillText('NABIZ', 176, 148);
  ctx.fillStyle = '#707782';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('GÜNCEL · FLAŞ · SON DAKİKA', 178, 178);

  // Divider line
  ctx.strokeStyle = '#111317';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(88, 224);
  ctx.lineTo(width - 88, 224);
  ctx.stroke();

  // Category & Flash pill
  let cursorX = 88;
  if (article.isFlash) {
    ctx.fillStyle = '#C81E1E';
    ctx.fillRect(cursorX, 266, 118, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('FLAŞ', cursorX + 32, 293);
    cursorX += 136;
  }

  ctx.fillStyle = '#1B365D';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(getCategoryLabel(article.category).toUpperCase(), cursorX, 294);

  // Headline
  ctx.fillStyle = '#111317';
  ctx.font = '700 64px Georgia, "Times New Roman", serif';
  const titleLines = wrapLines(ctx, article.title, width - 176, 6);
  let y = 392;
  for (const line of titleLines) {
    ctx.fillText(line, 88, y);
    y += 78;
  }

  // Summary excerpt
  if (article.summary) {
    y += 26;
    ctx.strokeStyle = '#C81E1E';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(88, y - 26);
    ctx.lineTo(88, y + 180);
    ctx.stroke();

    ctx.fillStyle = '#374151';
    ctx.font = '400 32px system-ui, -apple-system, sans-serif';
    const sumLines = wrapLines(ctx, article.summary, width - 216, 6);
    for (const line of sumLines) {
      ctx.fillText(line, 120, y + 6);
      y += 46;
    }
  }

  // Footer box
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(88, height - 244, width - 176, 134);
  ctx.strokeStyle = '#E1DBD0';
  ctx.lineWidth = 2;
  ctx.strokeRect(88, height - 244, width - 176, 134);

  ctx.fillStyle = article.sourceColor || '#C81E1E';
  ctx.beginPath();
  ctx.arc(130, height - 190, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#111317';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(article.source || 'NABIZ', 154, height - 181);

  ctx.fillStyle = '#707782';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText(formatFullDateTime(article.publishedAt), 120, height - 140);

  if (article.clusterSize > 1) {
    ctx.fillStyle = '#1B365D';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`${article.clusterSize} farklı kaynak`, width - 310, height - 181);
  }

  ctx.fillStyle = '#C81E1E';
  ctx.font = '700 24px ui-monospace, monospace';
  ctx.fillText('haber.yildizhanpos.com', width - 418, height - 140);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export async function shareOrDownloadNewsCard(article) {
  const blob = await generateNewsCardBlob(article);
  if (!blob) throw new Error('Görsel oluşturulamadı.');
  const filename = `nabiz-${Date.now()}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ title: article.title, files: [file] });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
