// ==========================================================
// 列車・武装デザイン（共有デザインから移植）
// ----------------------------------------------------------
// Gemini共有のデザインサンドボックスから描画関数のみを移植。
// テスト用UI・抽出機能は含めない。
// ==========================================================

const TrainDesign = (function () {
    let ctx: any = null;
    let wheelAngle = 0;
    let timeGlobal = 0;
    let isNightGlobal = false;

            const SLOTS = [
                { id: 0, label: '1両 主', fullLabel: '第1両 ブリッジ上部 (1基)', lx: -96,  ly: -184, isSide: false, scale: 1.04 },
                { id: 1, label: '2両 上', fullLabel: '第2両 上部',               lx: -340, ly: -150, isSide: false, scale: 0.94 },
                { id: 2, label: '2両 側', fullLabel: '第2両 側面',               lx: -340, ly: -76,  isSide: true,  scale: 0.86 },
                { id: 3, label: '3両 上', fullLabel: '第3両 上部',               lx: -538, ly: -140, isSide: false, scale: 0.94 },
                { id: 4, label: '3両 側', fullLabel: '第3両 側面',               lx: -538, ly: -76,  isSide: true,  scale: 0.86 },
                { id: 5, label: '4両 上', fullLabel: '第4両 上部',               lx: -730, ly: -166, isSide: false, scale: 0.90 },
                { id: 6, label: '4両 側', fullLabel: '第4両 側面',               lx: -730, ly: -76,  isSide: true,  scale: 0.86 }
            ];

            function getPalette(isNight) {
                if (isNight) {
                    return {
                        armorHighlight: '#e2ebf4',
                        armorLight: '#bcc9d8',
                        armorMid: '#7f92a8',
                        armorDark: '#364457',
                        armorDeep: '#131c2b',
                        accentBlue: '#0ea5e9',
                        accentBlueBright: '#38bdf8',
                        accentBlueDeep: '#0369a1',
                        panelLine: 'rgba(15, 23, 42, 0.56)',
                        panelEdge: 'rgba(241, 245, 249, 0.48)',
                        rim: 'rgba(224, 242, 254, 0.65)',
                        rivet: '#d8e3ee',
                        gunMetal: '#4f5e70',
                        gunBarrel: '#2b3645',
                        gunHighlight: '#a5b7ca',
                        wheelRim: '#8394a8',
                        wheelDark: '#162030',
                        rod: '#b4c3d4',
                        amberGlow: '#f59e0b',
                        amberCore: '#fef08a',
                        headlight: '#f0f9ff',
                        navCyan: '#38bdf8',
                        ventGlow: 'rgba(56, 189, 248, 0.85)',
                        ventCore: '#e0f2fe'
                    };
                }
                return {
                    armorHighlight: '#f4f7fa',
                    armorLight: '#dde4ec',
                    armorMid: '#98a6b6',
                    armorDark: '#475569',
                    armorDeep: '#1c2532',
                    accentBlue: '#0284c7',
                    accentBlueBright: '#0ea5e9',
                    accentBlueDeep: '#075985',
                    panelLine: 'rgba(30, 41, 59, 0.42)',
                    panelEdge: 'rgba(255, 255, 255, 0.72)',
                    rim: 'rgba(255, 255, 255, 0.70)',
                    rivet: '#cbd5e1',
                    gunMetal: '#526070',
                    gunBarrel: '#2e3846',
                    gunHighlight: '#9fb0c2',
                    wheelRim: '#6d7a8a',
                    wheelDark: '#1b222c',
                    rod: '#94a3b8',
                    amberGlow: '#d97706',
                    amberCore: '#fcd34d',
                    headlight: '#fefce8',
                    navCyan: '#0284c7',
                    ventGlow: 'rgba(14, 165, 233, 0.65)',
                    ventCore: '#bae6fd'
                };
            }

            function drawRivets(x1, y1, x2, y2, count, color, r = 1.2) {
                ctx.fillStyle = color;
                for (let i = 0; i <= count; i++) {
                    const t = i / count;
                    ctx.beginPath();
                    ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            function drawDriveWheel(cx, cy, r, angle, pal) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.fillStyle = pal.wheelRim;
                ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = pal.wheelDark;
                ctx.beginPath(); ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2); ctx.fill();
                ctx.rotate(angle);
                ctx.strokeStyle = pal.wheelRim;
                ctx.lineWidth = 2;
                for (let i = 0; i < 8; i++) {
                    const a = (i * Math.PI) / 4;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(a) * (r - 3.5), Math.sin(a) * (r - 3.5));
                    ctx.stroke();
                }
                ctx.fillStyle = pal.armorMid;
                ctx.beginPath();
                ctx.arc(0, 0, r - 4, Math.PI * 0.65, Math.PI * 1.35);
                ctx.lineTo(0, 0);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = pal.armorHighlight;
                ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }

            function drawSmallWheel(cx, cy, r, angle, pal) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.fillStyle = pal.wheelRim;
                ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = pal.wheelDark;
                ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.fill();
                ctx.rotate(angle);
                ctx.strokeStyle = pal.wheelRim;
                ctx.lineWidth = 1.6;
                for (let i = 0; i < 4; i++) {
                    const a = (i * Math.PI) / 2;
                    ctx.beginPath();
                    ctx.moveTo(-Math.cos(a) * (r - 3), -Math.sin(a) * (r - 3));
                    ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
                    ctx.stroke();
                }
                ctx.fillStyle = pal.armorHighlight;
                ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }

            function drawBogie(cx, cy, r, spacing, angle, pal) {
                drawSmallWheel(cx - spacing * 0.5, cy, r, angle, pal);
                drawSmallWheel(cx + spacing * 0.5, cy, r, angle, pal);
                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorHighlight;
                ctx.lineWidth = 1.2;
                ctx.fillRect(cx - spacing * 0.5 - 6, cy - 6, spacing + 12, 10);
                ctx.strokeRect(cx - spacing * 0.5 - 6, cy - 6, spacing + 12, 10);
            }

            function drawPanelRect(x, y, w, h, pal) {
                ctx.strokeStyle = pal.panelLine;
                ctx.lineWidth = 1;
                ctx.strokeRect(x, y, w, h);
                ctx.strokeStyle = pal.panelEdge;
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(x + 1, y + h - 1);
                ctx.lineTo(x + 1, y + 1);
                ctx.lineTo(x + w - 1, y + 1);
                ctx.stroke();
            }

            function drawArmorParapet(x1, x2, yBase, height, pal) {
                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(x1, yBase);
                ctx.lineTo(x1 + 3.5, yBase - height);
                ctx.lineTo(x2 - 3.5, yBase - height);
                ctx.lineTo(x2, yBase);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = pal.armorHighlight;
                ctx.fillRect(x1 + 3.5, yBase - height, (x2 - x1) - 7, 1.5);
                const span = x2 - x1;
                const segs = Math.max(2, Math.floor(span / 14));
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.0;
                for (let i = 1; i < segs; i++) {
                    const sx = x1 + (span * i) / segs;
                    ctx.beginPath();
                    ctx.moveTo(sx, yBase - height + 1.5);
                    ctx.lineTo(sx, yBase);
                    ctx.stroke();
                }
                ctx.fillStyle = '#090e17';
                for (let sx = x1 + 6; sx < x2 - 7; sx += 11) {
                    ctx.fillRect(sx, yBase - 2.6, 3.5, 1.4);
                }
            }

            function drawBlastBulkhead(x, y, w, h, pal, isNight) {
                ctx.fillStyle = pal.armorMid;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.4;
                ctx.fillRect(x, y, w, h);
                ctx.strokeRect(x, y, w, h);
                ctx.strokeStyle = pal.armorHighlight;
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(x + 1, y + h - 1);
                ctx.lineTo(x + 1, y + 1);
                ctx.lineTo(x + w - 1, y + 1);
                ctx.stroke();
                const midY = y + h * 0.5 - 1.5;
                ctx.fillStyle = pal.armorDark;
                ctx.fillRect(x + 2, midY, w - 4, 3.2);
                ctx.fillStyle = pal.armorHighlight;
                ctx.fillRect(x + 2, midY, w - 4, 0.8);
                ctx.strokeStyle = pal.panelLine;
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.moveTo(x + w * 0.34, y + 2);
                ctx.lineTo(x + w * 0.34, y + h - 2);
                ctx.moveTo(x + w * 0.68, y + 2);
                ctx.lineTo(x + w * 0.68, y + h - 2);
                ctx.stroke();
                if (w >= 26 && h >= 14) {
                    ctx.fillStyle = isNight ? pal.navCyan : pal.accentBlueDeep;
                    ctx.fillRect(x + w - 7, y + 3, 3.5, 1.3);
                }
                ctx.fillStyle = pal.rivet;
                for (const bx of [x + 2.5, x + w - 2.5]) {
                    for (const by of [y + 2.5, y + h - 2.5]) {
                        ctx.beginPath(); ctx.arc(bx, by, 0.65, 0, Math.PI * 2); ctx.fill();
                    }
                }
            }

            function drawEraCluster(x, y, cols, rows, blockW, blockH, gap, pal) {
                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        const bx = x + c * (blockW + gap);
                        const by = y + r * (blockH + gap);
                        ctx.fillStyle = pal.armorDark;
                        ctx.fillRect(bx, by, blockW, blockH);
                        ctx.fillStyle = pal.armorMid;
                        ctx.fillRect(bx + 0.6, by + 0.6, blockW - 1.4, blockH - 1.8);
                        ctx.fillStyle = pal.armorHighlight;
                        ctx.fillRect(bx + 0.6, by + 0.6, blockW - 1.4, 1.1);
                        ctx.strokeStyle = pal.armorDeep;
                        ctx.lineWidth = 0.8;
                        ctx.strokeRect(bx, by, blockW, blockH);
                    }
                }
            }

            function drawStructuralConduit(x, yTop, yBot, w, pal) {
                ctx.fillStyle = pal.armorDeep;
                ctx.fillRect(x - 1, yTop, w + 2, yBot - yTop);
                ctx.fillStyle = pal.armorDark;
                ctx.fillRect(x, yTop, w, yBot - yTop);
                ctx.fillStyle = pal.armorHighlight;
                ctx.fillRect(x + 1, yTop, Math.max(1.2, w * 0.25), yBot - yTop);
                for (let cy = yTop + 6; cy <= yBot - 6; cy += 16) {
                    ctx.fillStyle = pal.armorMid;
                    ctx.strokeStyle = pal.armorDeep;
                    ctx.lineWidth = 0.9;
                    ctx.fillRect(x - 1.5, cy, w + 3, 3.6);
                    ctx.strokeRect(x - 1.5, cy, w + 3, 3.6);
                }
            }

            function drawMicroDeckLights(x, y, w, count, color, isNight) {
                if (count <= 0) return;
                const step = w / count;
                ctx.save();
                ctx.fillStyle = color;
                ctx.globalAlpha = isNight ? 0.72 : 0.35;
                for (let i = 0; i < count; i++) {
                    ctx.fillRect(x + i * step + 1, y, Math.max(1.8, step * 0.42), 1.0);
                }
                ctx.restore();
            }

            function drawArmorLouver(x, y, w, h, step, pal) {
                ctx.fillStyle = pal.armorDeep;
                ctx.fillRect(x, y, w, h);
                for (let ly = y + 3; ly <= y + h - 3; ly += step) {
                    ctx.fillStyle = pal.armorMid;
                    ctx.fillRect(x + 2, ly, w - 4, 1.8);
                    ctx.fillStyle = pal.panelEdge;
                    ctx.fillRect(x + 2, ly, w - 4, 0.6);
                }
                ctx.strokeStyle = pal.armorHighlight;
                ctx.lineWidth = 0.9;
                ctx.strokeRect(x, y, w, h);
            }

            function drawWeaponMount(cx, baseY, width, height, pal) {
                const hw = width * 0.5;
                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(cx - hw, baseY);
                ctx.lineTo(cx - hw + 8, baseY - height);
                ctx.lineTo(cx + hw - 8, baseY - height);
                ctx.lineTo(cx + hw, baseY);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = pal.armorHighlight;
                ctx.fillRect(cx - hw + 10, baseY - height - 2, width - 20, 2.8);
                ctx.strokeStyle = pal.amberGlow;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(cx - hw + 14, baseY - height);
                ctx.lineTo(cx + hw - 14, baseY - height);
                ctx.stroke();
            }

            function drawSideWeaponMount(cx, cy, size, pal) {
                const hs = size * 0.5;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.roundRect(-hs, -hs, size, size, 4);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = pal.accentBlueBright;
                ctx.lineWidth = 1.0;
                ctx.globalAlpha = 0.55;
                ctx.beginPath(); ctx.arc(0, 0, hs * 0.62, 0, Math.PI * 2); ctx.stroke();
                ctx.globalAlpha = 1.0;
                ctx.fillStyle = pal.armorDeep;
                ctx.beginPath(); ctx.arc(0, 0, hs * 0.42, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = pal.armorHighlight;
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(-hs * 0.25, 0); ctx.lineTo(hs * 0.25, 0);
                ctx.moveTo(0, -hs * 0.25); ctx.lineTo(0, hs * 0.25);
                ctx.stroke();
                ctx.restore();
            }

            function drawDummyTurret(cx, baseY, opts, pal, isNight) {
                const { width = 24, height = 10, barrelLen = 20, barrelWidth = 2.6, twin = false, angleDeg = -2, facing = 1 } = opts;
                ctx.save();
                ctx.translate(cx, baseY);
                ctx.scale(facing, 1);

                ctx.save();
                ctx.translate(width * 0.22, -height * 0.54);
                ctx.rotate((angleDeg * Math.PI) / 180);
                const drawSingleBarrel = (offsetY) => {
                    ctx.fillStyle = pal.gunMetal;
                    ctx.strokeStyle = pal.armorDeep;
                    ctx.lineWidth = 0.9;
                    ctx.fillRect(0, offsetY - barrelWidth * 0.72, barrelLen * 0.36, barrelWidth * 1.44);
                    ctx.strokeRect(0, offsetY - barrelWidth * 0.72, barrelLen * 0.36, barrelWidth * 1.44);
                    ctx.fillStyle = pal.gunBarrel;
                    ctx.fillRect(barrelLen * 0.30, offsetY - barrelWidth * 0.45, barrelLen * 0.70, barrelWidth * 0.90);
                    ctx.fillStyle = pal.gunHighlight;
                    ctx.fillRect(barrelLen * 0.30, offsetY - barrelWidth * 0.45, barrelLen * 0.70, Math.max(0.9, barrelWidth * 0.24));
                    ctx.fillStyle = pal.gunMetal;
                    ctx.strokeStyle = pal.armorDeep;
                    ctx.fillRect(barrelLen - 3, offsetY - barrelWidth * 0.65, 3.5, barrelWidth * 1.30);
                    ctx.strokeRect(barrelLen - 3, offsetY - barrelWidth * 0.65, 3.5, barrelWidth * 1.30);
                };
                if (twin) {
                    drawSingleBarrel(-barrelWidth * 0.85);
                    drawSingleBarrel(barrelWidth * 0.85);
                } else {
                    drawSingleBarrel(0);
                }
                ctx.restore();

                ctx.fillStyle = pal.armorDeep;
                ctx.fillRect(-width * 0.48, -2.2, width * 0.96, 2.2);
                const tGrad = ctx.createLinearGradient(0, -height, 0, 0);
                tGrad.addColorStop(0, pal.armorHighlight);
                tGrad.addColorStop(0.45, pal.armorLight);
                tGrad.addColorStop(1, pal.armorMid);
                ctx.fillStyle = tGrad;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(-width * 0.50, -1.5);
                ctx.lineTo(-width * 0.40, -height);
                ctx.lineTo(width * 0.22, -height);
                ctx.lineTo(width * 0.48, -height * 0.42);
                ctx.lineTo(width * 0.48, -1.5);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = pal.accentBlue;
                ctx.fillRect(-width * 0.34, -height * 0.52, width * 0.42, 2.2);
                ctx.fillStyle = pal.armorDark;
                ctx.fillRect(-width * 0.24, -height - 2, width * 0.28, 2);
                ctx.fillStyle = isNight ? pal.navCyan : pal.accentBlueDeep;
                ctx.fillRect(width * 0.14, -height * 0.78, 3.5, 2);
                ctx.restore();
            }

            function drawSideSponson(cx, cy, facing, pal, isNight) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.scale(facing, 1);
                ctx.fillStyle = pal.armorDeep;
                ctx.beginPath();
                ctx.moveTo(-13, -7); ctx.lineTo(13, -7); ctx.lineTo(13, 6);
                ctx.lineTo(8, 10); ctx.lineTo(-9, 10); ctx.lineTo(-13, 6);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                ctx.moveTo(-12.5, -6.5); ctx.lineTo(-9.5, -9.5); ctx.lineTo(9.5, -9.5);
                ctx.lineTo(12.5, -6.5); ctx.lineTo(12.5, 4); ctx.lineTo(9.5, 6.5);
                ctx.lineTo(-9.5, 6.5); ctx.lineTo(-12.5, 4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = pal.armorHighlight;
                ctx.fillRect(-9, -8.5, 18, 1.2);
                ctx.fillStyle = pal.accentBlue;
                ctx.fillRect(-10, -6.5, 20, 1.8);
                ctx.fillStyle = '#070c14';
                ctx.fillRect(-7.5, -3.4, 15, 7.2);
                ctx.fillStyle = pal.gunBarrel;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 0.7;
                ctx.fillRect(2, -3.1, 13, 2.5); ctx.strokeRect(2, -3.1, 13, 2.5);
                ctx.fillRect(2, 0.5, 13, 2.5);  ctx.strokeRect(2, 0.5, 13, 2.5);
                ctx.fillStyle = pal.gunHighlight;
                ctx.fillRect(2, -3.1, 13, 0.85);
                ctx.fillRect(2, 0.5, 13, 0.85);
                ctx.fillStyle = isNight ? pal.navCyan : pal.accentBlueDeep;
                ctx.fillRect(-6, -2.3, 3.6, 2.2);
                ctx.restore();
            }

            // 先頭車両（重装甲機関車）
            function drawLocomotive(pal, isNight) {
                const angle = wheelAngle;
                if (isNight) {
                    const beamGrad = ctx.createLinearGradient(228, -48, 660, -25);
                    beamGrad.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
                    beamGrad.addColorStop(0.45, 'rgba(186, 230, 253, 0.14)');
                    beamGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
                    ctx.fillStyle = beamGrad;
                    ctx.beginPath();
                    ctx.moveTo(226, -54); ctx.lineTo(660, -124);
                    ctx.lineTo(660, 16);   ctx.lineTo(226, -38);
                    ctx.closePath();
                    ctx.fill();
                }

                ctx.fillStyle = pal.armorDeep;
                ctx.fillRect(-230, -52, 445, 36);
                drawSmallWheel(172, -16, 15, angle * 1.35, pal);
                drawSmallWheel(136, -16, 15, angle * 1.35, pal);

                const driveR = 23, driveY = -23, driveXs = [15, 65, 115];
                for (const dx of driveXs) drawDriveWheel(dx, driveY, driveR, angle, pal);
                const crankR = 9;
                const rodOffsetX = Math.cos(angle) * crankR;
                const rodOffsetY = Math.sin(angle) * crankR;
                ctx.strokeStyle = pal.rod;
                ctx.lineWidth = 4.8;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(driveXs[0] + rodOffsetX, driveY + rodOffsetY);
                ctx.lineTo(driveXs[2] + rodOffsetX, driveY + rodOffsetY);
                ctx.stroke();

                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorHighlight;
                ctx.lineWidth = 1.6;
                ctx.fillRect(124, -46, 38, 26); ctx.strokeRect(124, -46, 38, 26);
                ctx.fillStyle = pal.accentBlue;
                ctx.fillRect(126, -42, 34, 3);
                ctx.strokeStyle = '#e2e8f0';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(128, -33);
                ctx.lineTo(driveXs[2] + rodOffsetX, driveY + rodOffsetY);
                ctx.stroke();

                drawBogie(-135, -16, 15, 36, angle * 1.35, pal);
                drawSmallWheel(-186, -16, 15, angle * 1.35, pal);

                const bodyGrad = ctx.createLinearGradient(0, -126, 0, -22);
                bodyGrad.addColorStop(0, pal.armorHighlight);
                bodyGrad.addColorStop(0.42, pal.armorLight);
                bodyGrad.addColorStop(0.84, pal.armorMid);
                bodyGrad.addColorStop(1, pal.armorDark);
                ctx.fillStyle = bodyGrad;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(-234, -22); ctx.lineTo(-234, -126); ctx.lineTo(-60, -126);
                ctx.lineTo(-38, -114); ctx.lineTo(32, -114);   ctx.lineTo(134, -108);
                ctx.lineTo(196, -90);  ctx.lineTo(226, -46);   ctx.lineTo(226, -20);
                ctx.lineTo(192, -20);  ctx.lineTo(186, -34);   ctx.lineTo(154, -34);
                ctx.lineTo(148, -44);  ctx.lineTo(-6, -44);    ctx.lineTo(-16, -22);
                ctx.lineTo(-98, -22);  ctx.lineTo(-106, -36);  ctx.lineTo(-206, -36);
                ctx.lineTo(-214, -22);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = pal.armorDark;
                ctx.strokeStyle = pal.armorDeep;
                ctx.lineWidth = 1.6;
                ctx.fillRect(-100, -48, 92, 24); ctx.strokeRect(-100, -48, 92, 24);
                drawPanelRect(-96, -44, 84, 16, pal);
                ctx.fillStyle = pal.armorHighlight;
                ctx.fillRect(-8, -50, 158, 7); ctx.strokeRect(-8, -50, 158, 7);
                drawEraCluster(-93, -43, 5, 2, 14, 6, 2, pal);

                drawPanelRect(-224, -120, 56, 34, pal);
                drawPanelRect(-162, -120, 48, 34, pal);
                drawPanelRect(-106, -120, 40, 34, pal);
                drawPanelRect(-58, -108, 42, 22, pal);
                drawPanelRect(-8, -108, 46, 22, pal);
                drawPanelRect(48, -104, 48, 19, pal);
                drawPanelRect(106, -102, 44, 17, pal);

                for (const bx of [-212, -160, -108, -16, 44, 102, 154]) {
                    ctx.fillStyle = pal.armorDark; ctx.fillRect(bx - 4, -110, 8, 64);
                    ctx.fillStyle = pal.armorHighlight; ctx.fillRect(bx - 4, -110, 2, 64);
                    ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.2; ctx.strokeRect(bx - 4, -110, 8, 64);
                }

                ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.6;
                ctx.fillRect(-234, -82, 434, 14); ctx.strokeRect(-234, -82, 434, 14);
                ctx.fillStyle = pal.accentBlue; ctx.fillRect(-233, -78.5, 432, 6.5);
                ctx.fillStyle = pal.accentBlueBright; ctx.fillRect(-233, -78.5, 432, 1.8);
                ctx.fillStyle = pal.armorHighlight; ctx.fillRect(-233, -81.5, 432, 1.6);

                drawRivets(-228, -70.5, 196, -70.5, 44, pal.rivet, 0.65);
                drawRivets(-228, -122, -66, -122, 18, pal.rivet, 0.65);

                drawSideSponson(-134, -99, 1, pal, isNight);
                drawArmorLouver(-204, -108, 34, 18, 4.2, pal);
                drawEraCluster(-204, -64, 3, 2, 11, 6, 2, pal);
                drawBlastBulkhead(-154, -64, 40, 18, pal, isNight);
                drawArmorLouver(-99, -63, 35, 13, 3.8, pal);
                drawEraCluster(0, -103, 3, 2, 11, 6, 2, pal);
                drawBlastBulkhead(-6, -66, 42, 14, pal, isNight);
                drawEraCluster(108, -66, 3, 2, 12, 5.5, 2, pal);
                drawMicroDeckLights(-202, -116, 32, 4, pal.amberCore, isNight);
                drawMicroDeckLights(-154, -116, 42, 5, pal.amberCore, isNight);

                ctx.fillStyle = pal.armorDeep;
                ctx.beginPath();
                ctx.moveTo(-58, -106); ctx.lineTo(-4, -106); ctx.lineTo(-4, -76);
                ctx.lineTo(-10, -70); ctx.lineTo(-52, -70); ctx.lineTo(-58, -76);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorHighlight; ctx.lineWidth = 1.4;
                ctx.fillRect(-54, -106, 46, 26); ctx.strokeRect(-54, -106, 46, 26);
                drawArmorLouver(-50, -102, 38, 18, 4.5, pal);
                drawArmorParapet(-58, -4, -106, 8, pal);
                drawDummyTurret(-31, -110, { width: 26, height: 11, barrelLen: 26, barrelWidth: 2.6, twin: true, angleDeg: -2, facing: 1 }, pal, isNight);

                drawBlastBulkhead(50, -104, 34, 20, pal, isNight);
                drawEraCluster(50, -66, 3, 2, 10, 5.5, 2, pal);
                drawStructuralConduit(88, -106, -51, 7, pal);

                ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(138, -105); ctx.lineTo(162, -105); ctx.lineTo(162, -99); ctx.lineTo(138, -105);
                ctx.closePath(); ctx.fill(); ctx.stroke();
                drawDummyTurret(150, -105, { width: 22, height: 9.5, barrelLen: 22, barrelWidth: 2.4, twin: false, angleDeg: 0, facing: 1 }, pal, isNight);

                ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(174, -95); ctx.lineTo(196, -95); ctx.lineTo(196, -88); ctx.lineTo(174, -95);
                ctx.closePath(); ctx.fill(); ctx.stroke();
                drawDummyTurret(185, -95, { width: 20, height: 8.5, barrelLen: 20, barrelWidth: 2.2, twin: false, angleDeg: -2, facing: 1 }, pal, isNight);

                const ramGrad = ctx.createLinearGradient(196, -34, 248, -2);
                ramGrad.addColorStop(0, pal.armorLight);
                ramGrad.addColorStop(0.5, pal.armorMid);
                ramGrad.addColorStop(1, pal.armorDark);
                ctx.fillStyle = ramGrad; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(192, -32); ctx.lineTo(226, -36); ctx.lineTo(248, -2); ctx.lineTo(198, -2);
                ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.strokeStyle = pal.accentBlue; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.moveTo(224, -31); ctx.lineTo(243, -5); ctx.stroke();
                ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(212, -33); ctx.lineTo(228, -3);
                ctx.moveTo(220, -35); ctx.lineTo(238, -3);
                ctx.stroke();
                ctx.fillStyle = pal.armorDark; ctx.fillRect(222, -40, 16, 12);
                ctx.fillStyle = pal.armorHighlight; ctx.fillRect(236, -43, 5, 18);

                ctx.fillStyle = pal.armorDeep; ctx.fillRect(208, -53, 14, 12);
                ctx.save();
                ctx.shadowColor = '#bae6fd'; ctx.shadowBlur = isNight ? 18 : 6;
                ctx.fillStyle = pal.headlight;
                ctx.beginPath(); ctx.arc(216, -47, 4.2, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
                ctx.save();
                ctx.shadowColor = pal.navCyan; ctx.shadowBlur = isNight ? 10 : 2;
                ctx.fillStyle = pal.navCyan;
                ctx.beginPath(); ctx.arc(193, -83, 2.5, 0, Math.PI * 2); ctx.fill();
                ctx.restore();

                const upperGrad = ctx.createLinearGradient(0, -172, 0, -114);
                upperGrad.addColorStop(0, pal.armorHighlight);
                upperGrad.addColorStop(0.55, pal.armorLight);
                upperGrad.addColorStop(1, pal.armorMid);
                ctx.fillStyle = upperGrad; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(-226, -126); ctx.lineTo(-226, -162); ctx.lineTo(-200, -172);
                ctx.lineTo(-56, -172); ctx.lineTo(-56, -126);
                ctx.closePath(); ctx.fill(); ctx.stroke();

                drawWeaponMount(-96, -172, 58, 12, pal);
                drawArmorLouver(-214, -152, 34, 18, 4.2, pal);
                drawEraCluster(-94, -150, 2, 2, 14, 6, 2, pal);
                drawMicroDeckLights(-172, -131, 66, 7, pal.amberCore, isNight);

                ctx.strokeStyle = pal.armorHighlight; ctx.lineWidth = 3;
                for (let py = -150; py <= -136; py += 7) {
                    ctx.beginPath(); ctx.moveTo(-172, py); ctx.lineTo(-100, py); ctx.stroke();
                }
                ctx.fillStyle = pal.accentBlueDeep;
                ctx.fillRect(-154, -154, 6, 22);
                ctx.fillRect(-124, -154, 6, 22);

                ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(-206, -172); ctx.lineTo(-202, -179); ctx.lineTo(-142, -179); ctx.lineTo(-138, -172);
                ctx.closePath(); ctx.fill(); ctx.stroke();
                for (const sx of [-194, -172, -150]) {
                    ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.6;
                    ctx.fillRect(sx - 6.5, -196, 13, 22); ctx.strokeRect(sx - 6.5, -196, 13, 22);
                    ctx.fillStyle = pal.accentBlue; ctx.fillRect(sx - 6, -188, 12, 4);
                    ctx.fillStyle = pal.armorHighlight; ctx.fillRect(sx - 8, -200, 16, 4.5); ctx.strokeRect(sx - 8, -200, 16, 4.5);
                }

                ctx.fillStyle = pal.armorDeep; ctx.fillRect(42, -130, 98, 24);
                ctx.save();
                const domeGrad = ctx.createLinearGradient(0, -170, 0, -120);
                domeGrad.addColorStop(0, pal.armorHighlight);
                domeGrad.addColorStop(0.45, pal.armorLight);
                domeGrad.addColorStop(0.82, pal.armorMid);
                domeGrad.addColorStop(1, pal.armorDark);
                ctx.fillStyle = domeGrad; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(10, -166); ctx.lineTo(140, -170);
                ctx.bezierCurveTo(190, -170, 194, -120, 140, -120);
                ctx.lineTo(10, -128);
                ctx.closePath(); ctx.fill(); ctx.stroke();

                ctx.fillStyle = pal.accentBlue;
                ctx.beginPath();
                ctx.moveTo(22, -134); ctx.lineTo(146, -132); ctx.lineTo(146, -129); ctx.lineTo(22, -131);
                ctx.closePath(); ctx.fill();

                const winGrad = ctx.createLinearGradient(30, -156, 180, -134);
                winGrad.addColorStop(0, '#92400e');
                winGrad.addColorStop(0.32, '#d97706');
                winGrad.addColorStop(0.72, pal.amberGlow);
                winGrad.addColorStop(1, pal.amberCore);
                ctx.save();
                ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = isNight ? 18 : 6;
                ctx.fillStyle = winGrad;
                ctx.beginPath();
                ctx.moveTo(40, -153); ctx.lineTo(144, -156);
                ctx.bezierCurveTo(182, -156, 182, -135, 144, -135);
                ctx.lineTo(40, -138);
                ctx.closePath(); ctx.fill();
                ctx.restore();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
                ctx.beginPath();
                ctx.moveTo(46, -151.5); ctx.lineTo(146, -153.5);
                ctx.bezierCurveTo(170, -153.5, 170, -147.5, 146, -147.5);
                ctx.lineTo(46, -147.5);
                ctx.closePath(); ctx.fill();

                ctx.save();
                ctx.beginPath();
                ctx.moveTo(40, -153); ctx.lineTo(144, -156);
                ctx.bezierCurveTo(182, -156, 182, -135, 144, -135);
                ctx.lineTo(40, -138);
                ctx.closePath(); ctx.clip();
                ctx.fillStyle = 'rgba(254, 249, 195, 0.42)';
                for (let lx = 48; lx <= 166; lx += 14) {
                    ctx.fillRect(lx, -151.2, 6, 1.2);
                    ctx.fillRect(lx + 4, -144.8, 5, 1.2);
                }
                ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(38, -149.2); ctx.lineTo(184, -149.8);
                ctx.moveTo(38, -142.8); ctx.lineTo(184, -143.0);
                ctx.stroke();
                ctx.lineWidth = 1.15;
                for (const px of [50, 62, 74, 86, 98, 110, 122, 134, 146, 158, 168]) {
                    ctx.beginPath(); ctx.moveTo(px, -157); ctx.lineTo(px, -134); ctx.stroke();
                }
                ctx.restore();

                ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(40, -153); ctx.lineTo(144, -156);
                ctx.bezierCurveTo(182, -156, 182, -135, 144, -135);
                ctx.lineTo(40, -138);
                ctx.closePath(); ctx.stroke();
                drawRivets(38, -126, 142, -123, 18, pal.rivet, 0.65);
                ctx.restore();

                ctx.fillStyle = '#0e1624';
                ctx.beginPath();
                ctx.moveTo(-28, -166); ctx.lineTo(198, -170); ctx.lineTo(186, -158); ctx.lineTo(24, -158);
                ctx.closePath(); ctx.fill();
                const visorGrad = ctx.createLinearGradient(0, -214, 0, -162);
                visorGrad.addColorStop(0, pal.armorHighlight);
                visorGrad.addColorStop(0.38, pal.armorLight);
                visorGrad.addColorStop(0.76, pal.armorMid);
                visorGrad.addColorStop(1, pal.armorDark);
                ctx.fillStyle = visorGrad; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(-66, -170); ctx.lineTo(-22, -204); ctx.lineTo(160, -214);
                ctx.lineTo(204, -190); ctx.lineTo(202, -170); ctx.lineTo(24, -166);
                ctx.lineTo(-10, -126); ctx.lineTo(-54, -126);
                ctx.closePath(); ctx.fill(); ctx.stroke();

                ctx.fillStyle = pal.accentBlue;
                ctx.beginPath();
                ctx.moveTo(-28, -178); ctx.lineTo(198, -187); ctx.lineTo(198, -180); ctx.lineTo(-28, -171);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = pal.accentBlueBright;
                ctx.beginPath();
                ctx.moveTo(-28, -178); ctx.lineTo(198, -187); ctx.lineTo(198, -185); ctx.lineTo(-28, -176);
                ctx.closePath(); ctx.fill();

                ctx.save();
                ctx.shadowColor = pal.navCyan; ctx.shadowBlur = isNight ? 10 : 2;
                ctx.fillStyle = pal.navCyan;
                ctx.fillRect(195, -177, 5, 3);
                ctx.restore();

                for (const rib of [
                    { topX: 164, topY: -212, botX: 174, botY: -170 },
                    { topX: 118, topY: -211, botX: 126, botY: -169 },
                    { topX: 72,  topY: -209, botX: 80,  botY: -168 },
                    { topX: 26,  topY: -207, botX: 34,  botY: -167 },
                    { topX: -14, topY: -202, botX: -28, botY: -136 }
                ]) {
                    ctx.beginPath(); ctx.moveTo(rib.topX, rib.topY); ctx.lineTo(rib.botX, rib.botY);
                    ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 6.5; ctx.stroke();
                    ctx.strokeStyle = pal.armorDark; ctx.lineWidth = 4.2; ctx.stroke();
                    ctx.strokeStyle = pal.armorHighlight; ctx.lineWidth = 1.6; ctx.stroke();
                }

                ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.moveTo(-226, -162); ctx.lineTo(-200, -172); ctx.lineTo(-66, -172);
                ctx.lineTo(-22, -204); ctx.lineTo(160, -214); ctx.lineTo(204, -190);
                ctx.stroke();

                ctx.strokeStyle = pal.panelLine; ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(-18, -194); ctx.lineTo(162, -203); ctx.lineTo(200, -184);
                ctx.stroke();
                drawRivets(-14, -198, 156, -208, 26, pal.rivet, 0.65);
            }

            // 後続車両（第2〜4両 / carIndex = 0, 1, 2）
            function drawTrailingCar(centerX, width, carIndex, pal) {
                const halfW = width * 0.5;
                const angle = wheelAngle * 1.35;
                const isNight = isNightGlobal;

                ctx.save();
                ctx.translate(centerX, 0);

                ctx.fillStyle = pal.armorDeep; ctx.fillRect(halfW - 4, -110, 22, 82);
                ctx.strokeStyle = pal.armorMid; ctx.lineWidth = 2;
                for (let gx = halfW; gx <= halfW + 14; gx += 5) {
                    ctx.beginPath(); ctx.moveTo(gx, -108); ctx.lineTo(gx, -30); ctx.stroke();
                }
                ctx.fillStyle = pal.armorDark; ctx.fillRect(halfW - 4, -38, 22, 14);
                ctx.fillStyle = pal.accentBlue; ctx.fillRect(halfW - 2, -78, 18, 5);

                ctx.fillStyle = pal.armorDeep; ctx.fillRect(-halfW + 6, -42, width - 12, 24);
                drawBogie(-halfW + 40, -15, 14, 34, angle, pal);
                drawBogie(halfW - 40, -15, 14, 34, angle, pal);

                const topH = carIndex === 0 ? 142 : (carIndex === 1 ? 132 : 138);
                const bodyGrad = ctx.createLinearGradient(0, -topH, 0, -20);
                bodyGrad.addColorStop(0, pal.armorHighlight);
                bodyGrad.addColorStop(0.45, pal.armorLight);
                bodyGrad.addColorStop(0.84, pal.armorMid);
                bodyGrad.addColorStop(1, pal.armorDark);
                ctx.fillStyle = bodyGrad; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(-halfW, -24); ctx.lineTo(-halfW, -114); ctx.lineTo(-halfW + 18, -topH);
                ctx.lineTo(halfW - 18, -topH); ctx.lineTo(halfW, -114); ctx.lineTo(halfW, -24);
                ctx.lineTo(halfW - 14, -24); ctx.lineTo(halfW - 18, -34); ctx.lineTo(halfW - 62, -34);
                ctx.lineTo(halfW - 68, -22); ctx.lineTo(-halfW + 68, -22); ctx.lineTo(-halfW + 62, -34);
                ctx.lineTo(-halfW + 18, -34); ctx.lineTo(-halfW + 14, -24);
                ctx.closePath(); ctx.fill(); ctx.stroke();

                ctx.fillStyle = pal.armorHighlight;
                ctx.beginPath();
                ctx.moveTo(-halfW + 18, -topH + 2); ctx.lineTo(halfW - 18, -topH + 2);
                ctx.lineTo(halfW - 4, -114); ctx.lineTo(-halfW + 4, -114);
                ctx.closePath();
                ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1.0;

                ctx.strokeStyle = pal.panelLine; ctx.lineWidth = 1;
                for (let sx = -halfW + 38; sx <= halfW - 38; sx += 34) {
                    ctx.beginPath(); ctx.moveTo(sx, -topH + 2); ctx.lineTo(sx, -114); ctx.stroke();
                }
                const midRoofY = (-topH - 114) * 0.5;
                ctx.strokeStyle = pal.panelEdge; ctx.lineWidth = 0.9;
                ctx.beginPath(); ctx.moveTo(-halfW + 10, midRoofY); ctx.lineTo(halfW - 10, midRoofY); ctx.stroke();

                drawPanelRect(-halfW + 12, -108, 42, 22, pal);
                drawPanelRect(halfW - 54, -108, 42, 22, pal);
                drawPanelRect(-halfW + 12, -62, 42, 22, pal);
                drawPanelRect(halfW - 54, -62, 42, 22, pal);

                ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.5;
                ctx.fillRect(-halfW, -82, width, 14); ctx.strokeRect(-halfW, -82, width, 14);
                ctx.fillStyle = pal.accentBlue; ctx.fillRect(-halfW + 1, -78.5, width - 2, 6.5);
                ctx.fillStyle = pal.accentBlueBright; ctx.fillRect(-halfW + 1, -78.5, width - 2, 1.8);
                ctx.fillStyle = pal.armorHighlight; ctx.fillRect(-halfW + 1, -81.5, width - 2, 1.5);

                for (const rx of [-halfW + 28, -28, 28, halfW - 28]) {
                    ctx.fillStyle = pal.armorDark; ctx.fillRect(rx - 4, -114, 8, 86);
                    ctx.fillStyle = pal.armorHighlight; ctx.fillRect(rx - 4, -114, 2, 86);
                    ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.2; ctx.strokeRect(rx - 4, -114, 8, 86);
                }
                ctx.fillStyle = pal.accentBlueDeep; ctx.fillRect(-62, -28, 124, 3);
                drawRivets(-halfW + 8, -70.5, halfW - 8, -70.5, 24, pal.rivet, 0.65);
                drawRivets(-halfW + 16, -112, halfW - 16, -112, 20, pal.rivet, 0.65);

                if (carIndex === 0) {
                    drawArmorParapet(-halfW + 20, -37, -topH, 7.5, pal);
                    drawArmorParapet(37, halfW - 20, -topH, 7.5, pal);
                    drawWeaponMount(0, -topH, 68, 8, pal);
                    drawPanelRect(-20, -108, 40, 22, pal);
                    ctx.fillStyle = '#090e17'; ctx.fillRect(-13, -101, 26, 6);
                    ctx.fillStyle = isNight ? pal.navCyan : pal.accentBlue; ctx.fillRect(-11, -99.5, 6, 3);
                    drawPanelRect(-20, -64, 40, 24, pal);
                    drawEraCluster(-19, -59, 3, 2, 11, 6, 2.2, pal);
                    drawSideWeaponMount(0, -76, 28, pal);
                    drawSideSponson(-48.5, -97, -1, pal, isNight);
                    drawSideSponson(48.5, -97, 1, pal, isNight);
                    drawBlastBulkhead(-92, -106, 15, 20, pal, isNight);
                    drawEraCluster(-92, -61, 2, 2, 6.5, 6.5, 2, pal);
                    drawStructuralConduit(75, -112, -40, 7, pal);
                    drawEraCluster(84, -106, 1, 3, 8, 5.5, 2, pal);
                    drawEraCluster(84, -61, 1, 2, 8, 6.5, 2, pal);
                    drawArmorLouver(-61.5, -60, 26, 16, 4.2, pal);
                    drawArmorLouver(35.5, -60, 26, 16, 4.2, pal);
                } else if (carIndex === 1) {
                    drawWeaponMount(0, -topH, 64, 8, pal);
                    drawArmorParapet(-halfW + 20, -35, -topH, 7, pal);
                    drawArmorParapet(35, halfW - 20, -topH, 7, pal);
                    ctx.fillStyle = pal.armorDeep; ctx.fillRect(-24, -108, 48, 58);
                    ctx.save();
                    if (isNight) { ctx.shadowColor = pal.navCyan; ctx.shadowBlur = 10; }
                    ctx.fillStyle = pal.ventGlow; ctx.fillRect(-19, -103, 38, 48);
                    ctx.fillStyle = pal.ventCore; ctx.globalAlpha = 0.45; ctx.fillRect(-12, -98, 24, 38);
                    ctx.restore();
                    ctx.fillStyle = pal.armorMid;
                    for (let sy = -102; sy <= -56; sy += 6) ctx.fillRect(-21, sy, 42, 3.3);
                    ctx.strokeStyle = pal.armorHighlight; ctx.lineWidth = 1.2; ctx.strokeRect(-24, -108, 48, 58);
                    ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.0;
                    for (const cx of [-25, 19]) for (const cy of [-109, -55]) { ctx.fillRect(cx, cy, 6, 6); ctx.strokeRect(cx, cy, 6, 6); }
                    drawSideWeaponMount(0, -76, 26, pal);
                    ctx.strokeStyle = pal.armorHighlight; ctx.lineWidth = 2.6;
                    for (const side of [-1, 1]) {
                        ctx.beginPath();
                        ctx.moveTo(side * 24, -100); ctx.lineTo(side * 62, -100);
                        ctx.moveTo(side * 24, -92); ctx.lineTo(side * 62, -92);
                        ctx.stroke();
                        ctx.fillStyle = pal.accentBlueDeep; ctx.fillRect(side * 44 - 2.5, -104, 5, 16);
                    }
                    drawStructuralConduit(-84, -112, -40, 7, pal);
                    drawEraCluster(-75.5, -60, 1, 2, 7, 7, 2, pal);
                    drawStructuralConduit(77, -112, -40, 7, pal);
                    drawEraCluster(68.5, -60, 1, 2, 7, 7, 2, pal);
                    drawSideSponson(-45.5, -52, -1, pal, isNight);
                    drawSideSponson(45.5, -52, 1, pal, isNight);
                } else {
                    ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(-halfW, -114); ctx.lineTo(-halfW - 14, -92);
                    ctx.lineTo(-halfW - 14, -28); ctx.lineTo(-halfW, -24);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = pal.accentBlue; ctx.lineWidth = 2.2;
                    ctx.beginPath(); ctx.moveTo(-halfW - 12, -90); ctx.lineTo(-halfW - 12, -32); ctx.stroke();
                    ctx.fillStyle = pal.armorMid;
                    for (const gy of [-54, -40]) ctx.fillRect(-halfW - 11, gy, 10, 3);
                    ctx.save(); ctx.shadowColor = '#ef4444'; ctx.shadowBlur = isNight ? 12 : 2;
                    ctx.fillStyle = '#ef4444'; ctx.fillRect(-halfW - 13, -72, 4, 10); ctx.restore();
                    ctx.save(); ctx.shadowColor = pal.navCyan; ctx.shadowBlur = isNight ? 8 : 2;
                    ctx.fillStyle = pal.navCyan; ctx.fillRect(-halfW - 13, -84, 4, 6); ctx.restore();
                    ctx.fillStyle = pal.armorDark; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(-halfW - 15, -108); ctx.lineTo(-halfW + 4, -108);
                    ctx.lineTo(-halfW + 4, -92); ctx.lineTo(-halfW - 14, -84);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = pal.armorHighlight; ctx.fillRect(-halfW - 14, -108, 17, 1.8);
                    drawDummyTurret(-halfW - 4, -108, { width: 20, height: 9.5, barrelLen: 18, barrelWidth: 2.3, twin: true, angleDeg: -8, facing: -1 }, pal, isNight);

                    ctx.fillStyle = pal.armorLight; ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(-46, -topH); ctx.lineTo(-38, -topH - 22);
                    ctx.lineTo(28, -topH - 22); ctx.lineTo(38, -topH);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = pal.accentBlue; ctx.fillRect(-37, -topH - 6, 66, 3);
                    ctx.fillStyle = isNight ? pal.amberGlow : '#d97706'; ctx.fillRect(-28, -topH - 15, 48, 4.5);
                    ctx.fillStyle = pal.armorDeep; ctx.fillRect(-28, -topH - 13.1, 48, 0.85);
                    for (let mx = -21; mx <= 14; mx += 7) ctx.fillRect(mx, -topH - 15, 1.0, 4.5);
                    drawWeaponMount(0, -topH - 22, 54, 6, pal);

                    ctx.fillStyle = pal.armorDark; ctx.fillRect(-75, -135, 8, 10);
                    ctx.strokeStyle = pal.armorHighlight; ctx.lineWidth = 1.7;
                    ctx.beginPath(); ctx.moveTo(-71, -134); ctx.lineTo(-71, -172); ctx.stroke();
                    const radarW = 10 + Math.abs(Math.sin(timeGlobal * 2.1)) * 10;
                    ctx.beginPath(); ctx.moveTo(-71 - radarW * 0.5, -166); ctx.lineTo(-71 + radarW * 0.5, -166);
                    ctx.strokeStyle = pal.armorDeep; ctx.lineWidth = 2.8; ctx.stroke();
                    ctx.strokeStyle = pal.accentBlueBright; ctx.lineWidth = 1.3; ctx.stroke();
                    if (Math.sin(timeGlobal * 4.5) > 0) {
                        ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 8;
                        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(-71, -173, 2.2, 0, Math.PI * 2); ctx.fill();
                        ctx.restore();
                    }

                    drawPanelRect(-20, -64, 40, 24, pal);
                    drawEraCluster(-19, -59, 3, 2, 11, 6, 2.2, pal);
                    drawSideWeaponMount(0, -76, 28, pal);
                    drawSideSponson(-45.5, -97, -1, pal, isNight);
                    drawSideSponson(45.5, -97, 1, pal, isNight);
                    drawBlastBulkhead(-86, -106, 17, 20, pal, isNight);
                    drawEraCluster(-86, -61, 2, 2, 7.5, 6.5, 2, pal);
                    drawStructuralConduit(73, -112, -40, 8, pal);
                    drawArmorLouver(-58.5, -60, 26, 16, 4.2, pal);
                    drawArmorLouver(32.5, -60, 26, 16, 4.2, pal);
                    drawArmorParapet(36, halfW - 20, -topH, 7, pal);
                }

                ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.moveTo(-halfW + 18, -topH); ctx.lineTo(halfW - 18, -topH); ctx.stroke();
                ctx.restore();
            }
            // [EXT:VEHICLE:END]

            // [EXT:WEAPONS:BEGIN]
            // ============================================================
            // MODULE 03: 全7カテゴリ武装描画（原本完全保持）
            // 依存変数: ctx（純粋関数としてそのまま移植可能）
            // ============================================================
            function getWeaponTheme(tier, isNight) {
                const themes = [
                    { main: '#9aa6b4', dark: '#465261', deep: '#1e2530', light: '#cbd5e1', trim: '#64748b', glow: '#f59e0b', core: '#fef08a', metal: '#334155' },
                    { main: '#b8cad6', dark: '#3f5363', deep: '#17232e', light: '#dce9f2', trim: '#10b981', glow: '#34d399', core: '#d1fae5', metal: '#334155' },
                    { main: '#bfd4ea', dark: '#2d4561', deep: '#101d2e', light: '#e0f0ff', trim: '#0ea5e9', glow: '#38bdf8', core: '#e0f2fe', metal: '#273a4f' },
                    { main: '#7e7396', dark: '#3a2b52', deep: '#191126', light: '#c4b5fd', trim: '#a855f7', glow: '#e879f9', core: '#fdf4ff', metal: '#2b203b' },
                    { main: '#464a54', dark: '#23262e', deep: '#0e1015', light: '#e5e7eb', trim: '#f59e0b', glow: '#fbbf24', core: '#fef9c3', metal: '#1f232b' },
                    { main: '#e2e8f0', dark: '#334155', deep: '#0f172a', light: '#ffffff', trim: '#f43f5e', glow: '#38bdf8', core: '#fff1f2', metal: '#1e293b' }
                ];
                return { ...themes[Math.min(5, Math.max(0, tier))], blur: isNight ? 10 : 4 };
            }

            function drawGlowLine(x1, y1, x2, y2, w, color, blur) {
                ctx.save();
                ctx.shadowColor = color;
                ctx.shadowBlur = blur;
                ctx.strokeStyle = color;
                ctx.lineWidth = w;
                ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
                ctx.restore();
            }

            function drawGlowOrb(x, y, r, color, coreColor, blur) {
                ctx.save();
                ctx.shadowColor = color;
                ctx.shadowBlur = blur;
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.fillStyle = coreColor;
                ctx.beginPath(); ctx.arc(x, y, r * 0.52, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }

            function drawWeaponRailgun(tier, isSide, isNight, time, fire) {
                const wt = getWeaponTheme(tier, isNight);
                const flameColors = ['#f97316', '#fb923c', '#38bdf8', '#f43f5e', '#fbbf24'];
                const flameCores  = ['#ffedd5', '#fef08a', '#e0f2fe', '#ffe4e6', '#ffffff'];
                const fc = flameColors[Math.min(4, tier)];
                const fcore = flameCores[Math.min(4, tier)];
                const pulse = 0.72 + 0.28 * Math.sin(time * (5 + tier * 1.4));
                const barrelLen = (isSide ? 42 : 68) + tier * (isSide ? 5.5 : 13);
                const railGap = 3.2 + tier * 0.85;
                if (!isSide) {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-18, -16); ctx.lineTo(16, -16); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = wt.trim; ctx.fillRect(-16, -6, 32, 2.5);
                }
                ctx.save();
                ctx.translate(isSide ? -4 : 0, isSide ? 0 : -18);
                ctx.rotate(isSide ? -0.05 : -0.10 - tier * 0.01);
                ctx.translate(-fire * 10, 0);

                const tankW = isSide ? 16 : 24 + tier * 3.5;
                ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.5;
                ctx.fillRect(-tankW - 4, -9 - tier * 0.9, tankW, 18 + tier * 1.8);
                ctx.strokeRect(-tankW - 4, -9 - tier * 0.9, tankW, 18 + tier * 1.8);
                drawGlowLine(-tankW, 0, -8, 0, 2.6 + tier * 0.4, fc, wt.blur * pulse);

                if (tier >= 3 && !isSide) {
                    ctx.fillStyle = tier === 4 ? wt.dark : '#3b1d2f';
                    ctx.strokeStyle = tier === 4 ? wt.trim : fc; ctx.lineWidth = 1.3;
                    ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-32 - (tier - 3) * 12, -24 - (tier - 3) * 6); ctx.lineTo(-18, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(-28 - (tier - 3) * 8, 17); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
                }

                ctx.save();
                ctx.shadowColor = fc; ctx.shadowBlur = (isNight ? 12 : 5) * pulse + tier * 2;
                ctx.fillStyle = fc; ctx.globalAlpha = 0.72 + pulse * 0.25;
                ctx.fillRect(0, -railGap * 0.5, barrelLen - 2, railGap);
                ctx.fillStyle = fcore;
                ctx.fillRect(0, -railGap * 0.22, barrelLen, railGap * 0.44);
                ctx.restore();

                const railH = (isSide ? 3.2 : 4.2) + tier * 0.55;
                ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.3;
                ctx.beginPath(); ctx.moveTo(-4, -railGap * 0.5 - railH); ctx.lineTo(barrelLen - 12, -railGap * 0.5 - railH * 0.85); ctx.lineTo(barrelLen + 6, -railGap * 0.5); ctx.lineTo(-4, -railGap * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(-4, railGap * 0.5); ctx.lineTo(barrelLen + 6, railGap * 0.5); ctx.lineTo(barrelLen - 12, railGap * 0.5 + railH * 0.85); ctx.lineTo(-4, railGap * 0.5 + railH); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.fillStyle = wt.trim; ctx.fillRect(4, -railGap * 0.5 - railH + 1, barrelLen - 22, 1.8);
                ctx.fillStyle = wt.light; ctx.fillRect(-2, railGap * 0.5 + 0.8, barrelLen - 18, 1.2);

                const ringCount = tier === 0 ? 1 : (tier === 1 ? 2 : tier + 1);
                for (let i = 0; i < ringCount; i++) {
                    const rx = 10 + (barrelLen - 24) * (i / Math.max(1, ringCount));
                    const rh = railGap + railH * 2 + 4 + (tier === 4 ? 2 : 0);
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = tier >= 3 ? wt.trim : wt.light; ctx.lineWidth = 1.0;
                    ctx.fillRect(rx, -rh * 0.5, 4.2, rh); ctx.strokeRect(rx, -rh * 0.5, 4.2, rh);
                }
                if (tier >= 2) {
                    const gh = 14 + tier * 2.5;
                    ctx.fillStyle = tier === 4 ? wt.trim : wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.4;
                    ctx.beginPath(); ctx.moveTo(-2, -gh); ctx.lineTo(9, -gh * 0.55); ctx.lineTo(9, gh * 0.55); ctx.lineTo(-2, gh); ctx.lineTo(-9, gh * 0.55); ctx.lineTo(-9, -gh * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
                    drawGlowOrb(1, 0, 3.2 + tier * 0.4, fc, fcore, wt.blur);
                }
                if (fire > 0.4) drawGlowOrb(barrelLen + 6, 0, 12 * fire, fc, fcore, 16);
                ctx.restore();
            }

            function drawWeaponVulcan(tier, isSide, isNight, time, fire) {
                const isZero = tier === 5;
                const wt = isZero
                    ? { main: '#2a2e38', dark: '#171920', deep: '#090a0d', light: '#64748b', trim: '#f59e0b', glow: '#84cc16', core: '#ecfccb', metal: '#111318', blur: isNight ? 12 : 5 }
                    : getWeaponTheme(tier, isNight);
                if (!isSide) {
                    const tw = 26 + tier * 3.5, th = 16 + tier * 2;
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    if (isZero) { ctx.moveTo(-tw * 0.68, 0); ctx.lineTo(-tw * 0.55, -th); ctx.lineTo(tw * 0.35, -th * 1.15); ctx.lineTo(tw * 0.62, -th * 0.35); ctx.lineTo(tw * 0.45, 0); }
                    else { ctx.moveTo(-tw * 0.55, 0); ctx.lineTo(-tw * 0.48, -th); ctx.lineTo(tw * 0.40, -th); ctx.lineTo(tw * 0.56, -th * 0.4); ctx.lineTo(tw * 0.52, 0); }
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = wt.trim; ctx.fillRect(-tw * 0.42, -th + 3, tw * 0.65, 2.4);
                }
                ctx.save();
                ctx.translate(isSide ? 0 : 4, isSide ? 0 : -16);
                ctx.translate(-fire * 4, 0);
                const magR = (isSide ? 7.5 : 9) + tier * 1.3;
                ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.arc(-14 - tier * 1.5, 2, magR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                if (tier >= 2) drawGlowOrb(-14 - tier * 1.5, 2, magR * 0.48, isZero ? '#a3e635' : (tier === 3 ? '#c084fc' : wt.glow), wt.core, wt.blur * 0.8);

                if (tier === 4) {
                    const bLen = isSide ? 40 : 62;
                    for (const oy of [-5.5, 5.5]) {
                        ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep;
                        ctx.fillRect(0, oy - 4.2, bLen * 0.45, 8.4); ctx.strokeRect(0, oy - 4.2, bLen * 0.45, 8.4);
                        ctx.fillStyle = wt.metal; ctx.fillRect(bLen * 0.42, oy - 3.1, bLen * 0.58, 6.2); ctx.strokeRect(bLen * 0.42, oy - 3.1, bLen * 0.58, 6.2);
                        ctx.fillStyle = wt.trim; ctx.fillRect(bLen - 8, oy - 3.8, 6, 7.6);
                        drawGlowLine(6, oy, bLen * 0.42, oy, 1.8, wt.glow, wt.blur);
                    }
                    ctx.fillStyle = wt.trim; ctx.fillRect(10, -10.5, 5, 21);
                    if (fire > 0.4) { drawGlowOrb(bLen + 4, -5.5, 8 * fire, '#fbbf24', '#fff', 12); drawGlowOrb(bLen + 4, 5.5, 8 * fire, '#fbbf24', '#fff', 12); }
                } else {
                    const barrels = isZero ? 6 : Math.min(5, 3 + Math.floor(tier / 1.5));
                    const bLen = (isSide ? 30 : 44) + tier * (isSide ? 2.5 : 4.2);
                    const spread = (isSide ? 4.2 : 5.2) + tier * 0.7;
                    for (let i = 0; i < barrels; i++) {
                        const phase = time * (fire > 0.1 ? 26 : 3.2) + (i * Math.PI * 2) / barrels;
                        const by = Math.sin(phase) * spread;
                        const bw = isZero ? 2.5 : 1.9 + tier * 0.2;
                        ctx.fillStyle = isZero ? '#3f4654' : wt.metal;
                        ctx.fillRect(0, by - bw * 0.5, bLen, bw);
                        if (isZero && fire > 0.15) drawGlowLine(bLen * 0.65, by, bLen, by, 1.4, '#a3e635', 8);
                    }
                    const clamps = isZero ? 3 : (tier >= 2 ? 2 : 1);
                    for (let c = 1; c <= clamps; c++) {
                        const cx = (bLen * c) / (clamps + 0.6);
                        ctx.fillStyle = tier >= 2 ? wt.dark : wt.main;
                        ctx.strokeStyle = tier >= 2 ? (isZero ? '#f59e0b' : wt.trim) : wt.deep;
                        ctx.lineWidth = 1.1;
                        ctx.fillRect(cx - 2, -spread - 2.4, 4.5, spread * 2 + 4.8);
                        ctx.strokeRect(cx - 2, -spread - 2.4, 4.5, spread * 2 + 4.8);
                    }
                    if (tier >= 1) {
                        ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.2;
                        ctx.beginPath(); ctx.moveTo(0, -spread - 4); ctx.lineTo(8, -spread - 2); ctx.lineTo(8, spread + 2); ctx.lineTo(0, spread + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
                    }
                    if (fire > 0.35) drawGlowOrb(bLen + 4, 0, 9 * fire, isZero ? '#a3e635' : wt.glow, '#fff', 12);
                }
                ctx.restore();
            }

            function drawWeaponAA(tier, isSide, isNight, time, fire) {
                const isWild = tier === 5;
                const wt = isWild
                    ? { main: '#f1f5f9', dark: '#293342', deep: '#0c121c', light: '#ffffff', trim: '#e11d48', glow: '#38bdf8', core: '#e0f2fe', metal: '#1e293b', blur: isNight ? 12 : 5 }
                    : getWeaponTheme(tier, isNight);
                const elev = isSide ? -0.58 : -0.68 - (tier >= 4 ? 0.06 : 0);
                if (!isSide) {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-14, -14); ctx.lineTo(14, -14); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
                    if (isWild) {
                        for (const s of [-1, 1]) {
                            ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep;
                            ctx.beginPath(); ctx.moveTo(s * 12, -10); ctx.lineTo(s * 32, -24); ctx.lineTo(s * 38, -15); ctx.lineTo(s * 16, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
                            drawGlowLine(s * 16, -11, s * 32, -21, 1.8, '#38bdf8', wt.blur);
                        }
                    }
                    if (tier >= 1 && tier < 5) {
                        ctx.strokeStyle = wt.light; ctx.lineWidth = 1.8;
                        ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(-16, -26); ctx.stroke();
                        if (tier >= 3) {
                            ctx.strokeStyle = tier === 4 ? wt.trim : wt.glow; ctx.lineWidth = 2.0;
                            ctx.beginPath(); ctx.arc(-16, -28, 7, -Math.PI * 0.85, Math.PI * 0.2); ctx.stroke();
                        } else {
                            ctx.fillStyle = wt.main; ctx.fillRect(-20, -30, 8, 6);
                        }
                    }
                }
                ctx.save();
                ctx.translate(0, isSide ? -2 : -14);
                ctx.rotate(elev);
                ctx.translate(-fire * 5, 0);
                const bLen = (isSide ? 32 : 48) + tier * (isSide ? 3.5 : 6.2);
                const count = tier === 0 ? 1 : (tier <= 2 ? 2 : (tier === 3 || isWild ? 4 : 2));
                const spacing = count === 4 ? 3.2 : (count === 2 ? 5.2 : 0);
                for (let i = 0; i < count; i++) {
                    const oy = count === 1 ? 0 : (i - (count - 1) * 0.5) * spacing;
                    const bw = tier === 4 ? 3.2 : (tier === 0 ? 3.0 : 2.2);
                    ctx.fillStyle = wt.metal; ctx.strokeStyle = wt.deep; ctx.lineWidth = 0.8;
                    ctx.fillRect(0, oy - bw * 0.5, bLen, bw); ctx.strokeRect(0, oy - bw * 0.5, bLen, bw);
                    if (tier === 2 || tier === 4 || isWild) {
                        ctx.fillStyle = tier === 4 ? wt.trim : (isWild ? '#e11d48' : '#38bdf8');
                        ctx.beginPath(); ctx.moveTo(bLen - 10, oy - bw * 1.15); ctx.lineTo(bLen + 7, oy); ctx.lineTo(bLen - 10, oy + bw * 1.15); ctx.closePath(); ctx.fill();
                    }
                }
                ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(10, -10); ctx.lineTo(16, 0); ctx.lineTo(10, 10); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
                if (tier >= 3) drawGlowOrb(2, 0, tier === 4 ? 4.4 : 3.2, isWild ? '#38bdf8' : wt.glow, wt.core, wt.blur);
                if (fire > 0.35) drawGlowOrb(bLen + 6, 0, 8 * fire, isWild ? '#38bdf8' : wt.glow, '#fff', 12);
                ctx.restore();
            }

            function drawWeaponTorpedo(tier, isSide, isNight, time, fire) {
                if (tier === 5) {
                    const pulse = 0.75 + 0.25 * Math.sin(time * 4.5);
                    if (!isSide) {
                        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5;
                        ctx.fillRect(-18, -14, 36, 14); ctx.strokeRect(-18, -14, 36, 14);
                    }
                    ctx.save();
                    ctx.translate(0, isSide ? 0 : -24);
                    for (const sy of [-12, 12]) {
                        ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.1;
                        ctx.fillRect(-22, sy - 4, 24, 8); ctx.strokeRect(-22, sy - 4, 24, 8);
                        ctx.fillStyle = '#0284c7'; ctx.fillRect(0, sy - 3, 4, 6);
                    }
                    const rr = isSide ? 13 : 17;
                    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.8;
                    ctx.beginPath(); ctx.arc(0, 0, rr - 3, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, 0, rr * 0.65, rr * 0.42, 0, 0, Math.PI * 2); ctx.fill();
                    drawGlowOrb(0, 0, rr * 0.34, '#38bdf8', '#ffffff', 14 * pulse);
                    ctx.fillStyle = '#f59e0b';
                    ctx.beginPath(); ctx.moveTo(rr - 2, -4); ctx.lineTo(rr + 18, 0); ctx.lineTo(rr - 2, 4); ctx.closePath(); ctx.fill();
                    if (fire > 0.25) drawGlowLine(0, -rr, 0, -rr - 85 * fire, 3.6, '#38bdf8', 14);
                    ctx.restore();
                    return;
                }
                const torpedoColors = [
                    { main: '#7b8794', dark: '#3e4752', deep: '#1c222a', light: '#cbd5e1', trim: '#64748b', glow: '#38bdf8' },
                    { main: '#bdd0d6', dark: '#375159', deep: '#152429', light: '#e2f1f5', trim: '#14b8a6', glow: '#2dd4bf' },
                    { main: '#334e7d', dark: '#1c2d4a', deep: '#0c1524', light: '#bfdbfe', trim: '#93c5fd', glow: '#60a5fa' },
                    { main: '#2e2a2c', dark: '#7f1d1d', deep: '#140c0c', light: '#fca5a5', trim: '#f59e0b', glow: '#fb923c' },
                    { main: '#18181b', dark: '#09090b', deep: '#000000', light: '#a1a1aa', trim: '#fbbf24', glow: '#f59e0b' }
                ];
                const wt = torpedoColors[tier];
                const rows = tier <= 2 ? 1 : 2;
                const tubeLen = (isSide ? 32 : 44) + tier * 4.5;
                if (!isSide) {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.4;
                    ctx.fillRect(-20, -10, 40, 10); ctx.strokeRect(-20, -10, 40, 10);
                }
                ctx.save();
                ctx.translate(0, isSide ? 0 : -15 - rows * 3.5);
                ctx.rotate(isSide ? 0 : -0.06);
                ctx.translate(-fire * 5, 0);
                const boxH = rows * 10 + 6 + (tier >= 1 ? 3 : 0);
                ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.roundRect(-tubeLen * 0.45, -boxH * 0.5, tubeLen, boxH, tier === 2 ? 6 : 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = wt.trim; ctx.fillRect(-tubeLen * 0.43, -boxH * 0.5 + 2, tubeLen - 4, 2.8);
                for (let r = 0; r < rows; r++) {
                    const ty = -boxH * 0.5 + 7 + r * 10;
                    ctx.fillStyle = wt.dark; ctx.fillRect(-tubeLen * 0.42, ty - 2.6, tubeLen - 2, 5.2);
                    ctx.fillStyle = wt.deep; ctx.fillRect(tubeLen * 0.53, ty - 2.8, 3.8, 5.6);
                    if (tier >= 2) drawGlowLine(-tubeLen * 0.36, ty, tubeLen * 0.48, ty, 1.3, wt.glow, isNight ? 6 : 2);
                }
                if (tier === 4) drawGlowOrb(0, 0, 6.2, '#f59e0b', '#000000', isNight ? 12 : 5);
                if (fire > 0.35) drawGlowOrb(tubeLen * 0.56, 0, 8 * fire, wt.glow, '#fef9c3', 12);
                ctx.restore();
            }

            function drawWeaponHowitzer(tier, isSide, isNight, time, fire) {
                const isWash = tier === 5;
                const wt = isWash
                    ? { main: '#e2e8f0', dark: '#334155', deep: '#0f172a', light: '#ffffff', trim: '#ef4444', glow: '#facc15', core: '#fef9c3', metal: '#1e293b', blur: isNight ? 12 : 5 }
                    : getWeaponTheme(tier, isNight);
                const elev = isSide ? -0.06 : (isWash || tier === 4 ? -0.14 : -0.18);
                if (!isSide) {
                    const tw = 28 + tier * 3.5, th = 16 + tier * 2;
                    ctx.fillStyle = tier === 0 ? wt.dark : wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.moveTo(-tw * 0.62, 0); ctx.lineTo(-tw * 0.50, -th); ctx.lineTo(tw * 0.36, -th); ctx.lineTo(tw * 0.54, -th * 0.3); ctx.lineTo(tw * 0.50, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = wt.trim; ctx.fillRect(-tw * 0.44, -th + 3, tw * 0.7, 2.8);
                }
                ctx.save();
                ctx.translate(isSide ? -2 : 4, isSide ? 0 : -15);
                ctx.rotate(elev);
                ctx.translate(-fire * 14, 0);
                const bLen = (isSide ? 40 : 62) + tier * (isSide ? 5 : 10);
                const bThick = (isSide ? 5.6 : 7.2) + tier * 1.15;
                if (tier >= 4) {
                    ctx.strokeStyle = isWash ? '#f59e0b' : wt.light; ctx.lineWidth = 2.0;
                    ctx.beginPath(); ctx.moveTo(-10, -bThick); ctx.lineTo(bLen * 0.55, -bThick * 0.8); ctx.lineTo(bLen * 0.55, bThick * 0.8); ctx.stroke();
                    if (isWash) {
                        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.4;
                        ctx.fillRect(-20, -bThick - 10, 32, 10); ctx.strokeRect(-20, -bThick - 10, 32, 10);
                        drawGlowLine(-16, -bThick - 5, 8, -bThick - 5, 3.0, '#facc15', wt.blur);
                    }
                }
                ctx.fillStyle = wt.metal; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.5;
                ctx.fillRect(-4, -bThick * 0.5, bLen, bThick); ctx.strokeRect(-4, -bThick * 0.5, bLen, bThick);
                ctx.fillStyle = wt.light; ctx.fillRect(-4, -bThick * 0.5 + 1, bLen, Math.max(1.2, bThick * 0.2));
                if (tier === 2) {
                    for (let i = 0; i < 3; i++) drawGlowLine(14 + i * 13, -bThick * 0.72, 14 + i * 13, bThick * 0.72, 3.2, '#38bdf8', wt.blur);
                }
                if (tier === 3) {
                    ctx.fillStyle = '#a855f7'; ctx.strokeStyle = '#191126';
                    ctx.beginPath(); ctx.moveTo(bLen - 16, -bThick * 1.1); ctx.lineTo(bLen + 14, 0); ctx.lineTo(bLen - 16, bThick * 1.1); ctx.closePath(); ctx.fill(); ctx.stroke();
                    drawGlowLine(6, 0, bLen - 4, 0, 2.2, '#f43f5e', wt.blur);
                } else {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = isWash || tier === 4 ? wt.trim : wt.deep; ctx.lineWidth = 1.3;
                    ctx.fillRect(bLen - 6, -bThick * 0.85, 11, bThick * 1.7); ctx.strokeRect(bLen - 6, -bThick * 0.85, 11, bThick * 1.7);
                }
                if (fire > 0.35) {
                    const br = (isWash || tier === 4 ? 22 : 12) * fire;
                    drawGlowOrb(bLen + 10, 0, br, isWash ? '#facc15' : '#f97316', '#ffffff', 18);
                }
                ctx.restore();
            }

            function drawWeaponMissile(tier, isSide, isNight, time, fire) {
                const isQuasar = tier === 5;
                const wt = isQuasar
                    ? { main: '#f1f5f9', dark: '#2e1065', deep: '#0f172a', light: '#ffffff', trim: '#38bdf8', glow: '#a855f7', core: '#f0f9ff', metal: '#1e1b4b', blur: isNight ? 13 : 5 }
                    : getWeaponTheme(tier, isNight);
                if (!isSide) {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.4;
                    ctx.fillRect(-18, -10, 36, 10); ctx.strokeRect(-18, -10, 36, 10);
                }
                ctx.save();
                ctx.translate(0, isSide ? -2 : -18);
                if (isQuasar) {
                    for (const s of [-1, 1]) {
                        ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.3;
                        ctx.beginPath(); ctx.moveTo(-4, s * 3); ctx.lineTo(-22, s * 19); ctx.lineTo(14, s * 15); ctx.lineTo(22, s * 4); ctx.closePath(); ctx.fill(); ctx.stroke();
                        drawGlowLine(-12, s * 13, 14, s * 9, 2.2, '#38bdf8', wt.blur);
                    }
                    ctx.save(); ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.8;
                    ctx.beginPath(); ctx.ellipse(2, 0, 14, 5 + Math.abs(Math.sin(time * 3)) * 3, 0.35, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
                    drawGlowOrb(2, 0, 6.2 + fire * 3, '#a855f7', '#e0f2fe', 14);
                } else {
                    ctx.rotate(isSide ? -0.32 : -0.45);
                    ctx.translate(-fire * 3, 0);
                    const pw = (isSide ? 28 : 38) + tier * 3.5;
                    const ph = (isSide ? 16 : 20) + tier * 2.5;
                    const rows = tier >= 3 ? 3 : 2;
                    const cols = tier === 0 ? 3 : (tier === 1 ? 4 : Math.min(5, 3 + Math.floor(tier / 1.5)));
                    ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.roundRect(-pw * 0.45, -ph * 0.5, pw, ph, tier === 2 ? 4 : 1.5); ctx.fill(); ctx.stroke();
                    if (tier === 4) { ctx.fillStyle = wt.trim; ctx.fillRect(-pw * 0.45, -ph * 0.5, pw * 0.16, ph); }
                    for (let r = 0; r < rows; r++) {
                        for (let c = 0; c < cols; c++) {
                            const cx = -pw * 0.32 + (pw * 0.72 * c) / Math.max(1, cols - 1);
                            const cy = -ph * 0.3 + (ph * 0.6 * r) / Math.max(1, rows - 1);
                            ctx.fillStyle = wt.deep; ctx.beginPath(); ctx.arc(cx, cy, 2.3, 0, Math.PI * 2); ctx.fill();
                            ctx.fillStyle = tier >= 3 ? wt.glow : (tier === 2 ? '#f59e0b' : '#ef4444');
                            ctx.beginPath(); ctx.arc(cx + 0.5, cy, 1.3, 0, Math.PI * 2); ctx.fill();
                        }
                    }
                    if (tier === 3) { ctx.fillStyle = '#c084fc'; ctx.fillRect(-6, -ph * 0.5 - 4, pw * 0.85, 3.2); }
                    if (fire > 0.3) drawGlowOrb(pw * 0.52, 0, 8 * fire, '#fb923c', '#fef9c3', 10);
                }
                ctx.restore();
            }

            function drawWeaponBeam(tier, isSide, isNight, time, fire) {
                const isKerau = tier === 5;
                const beamColors = ['#f97316', '#10b981', '#38bdf8', '#d946ef', '#facc15', '#38bdf8'];
                const beamCores  = ['#ffedd5', '#d1fae5', '#e0f2fe', '#fae8ff', '#ffffff', '#fef08a'];
                const bc = beamColors[tier], bcore = beamCores[tier];
                const wt = isKerau
                    ? { main: '#f1f5f9', dark: '#1e293b', deep: '#090d16', light: '#ffffff', trim: '#facc15', glow: '#38bdf8', core: '#fef08a', metal: '#0f172a', blur: isNight ? 14 : 6 }
                    : getWeaponTheme(tier, isNight);
                const pulse = 0.72 + 0.28 * Math.sin(time * 7);
                if (!isSide) {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-16, -15); ctx.lineTo(16, -15); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
                }
                ctx.save();
                ctx.translate(isSide ? 0 : 2, isSide ? 0 : -19);
                if (tier === 3 || tier === 4) {
                    ctx.save(); ctx.shadowColor = bc; ctx.shadowBlur = wt.blur; ctx.fillStyle = bc;
                    ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(-22, -26 - (tier - 3) * 6); ctx.lineTo(-8, -14); ctx.closePath(); ctx.fill(); ctx.restore();
                }
                if (tier === 0) {
                    ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#1e2530'; ctx.fillRect(-16, -8, 22, 16); ctx.strokeRect(-16, -8, 22, 16);
                    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(6, -11); ctx.lineTo(24, -14); ctx.lineTo(24, 14); ctx.lineTo(6, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
                    drawGlowOrb(22, 0, 5.5 + fire * 4, bc, bcore, wt.blur * pulse);
                } else if (tier === 1) {
                    ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.fillRect(-16, -9, 26, 18); ctx.strokeRect(-16, -9, 26, 18);
                    for (const oy of [-9, 0, 9]) { ctx.fillStyle = wt.dark; ctx.fillRect(8, oy - 2.2, 28, 4.4); drawGlowOrb(36, oy, 2.5 + fire * 2, bc, bcore, wt.blur); }
                    drawGlowOrb(12, 0, 5, bc, bcore, wt.blur * pulse);
                } else if (tier === 4) {
                    ctx.fillStyle = wt.dark; ctx.strokeStyle = wt.trim; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.arc(4, 0, 17, Math.PI * 0.52, Math.PI * 1.48); ctx.lineTo(22, -16); ctx.lineTo(22, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
                    for (const sy of [-12, 12]) { ctx.strokeStyle = wt.trim; ctx.lineWidth = 2.0; ctx.beginPath(); ctx.moveTo(18, sy); ctx.lineTo(44, 0); ctx.stroke(); }
                    drawGlowOrb(44, 0, 5.2 + fire * 5, bc, bcore, 16 * pulse);
                } else if (isKerau) {
                    for (const s of [-1, 1]) {
                        ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.lineWidth = 1.4;
                        ctx.beginPath(); ctx.moveTo(-18, s * 6); ctx.lineTo(4, s * 17); ctx.lineTo(46, s * 12); ctx.lineTo(30, s * 7); ctx.closePath(); ctx.fill(); ctx.stroke();
                        drawGlowLine(4, s * 14, 42, s * 11, 2.0, '#facc15', wt.blur);
                    }
                    ctx.save(); ctx.translate(16, Math.sin(time * 4) * 1.8);
                    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 16; ctx.fillStyle = '#38bdf8';
                    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(14, 0); ctx.lineTo(0, 10); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = '#fef08a';
                    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(7, 0); ctx.lineTo(0, 5); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
                    ctx.restore();
                } else {
                    ctx.fillStyle = wt.main; ctx.strokeStyle = wt.deep; ctx.fillRect(-16, -9, 32, 18); ctx.strokeRect(-16, -9, 32, 18);
                    const bLen = tier === 3 ? 44 : 34;
                    if (tier === 3) {
                        for (const oy of [-5, 5]) { ctx.fillStyle = wt.dark; ctx.fillRect(14, oy - 3.2, bLen - 10, 6.4); drawGlowLine(14, oy, bLen + 2, oy, 2.0, bc, wt.blur); }
                    } else {
                        ctx.fillStyle = wt.dark; ctx.fillRect(14, -4, bLen - 10, 8);
                        drawGlowOrb(24, 0, 6.5, bc, bcore, wt.blur);
                        drawGlowOrb(36, 0, 4.5 + fire * 3, bc, bcore, wt.blur);
                    }
                }
                ctx.restore();
            }

            function drawWeaponModel(cat, rarity, isSide, isNight, time, fireLevel) {
                if (cat === 'railgun')       drawWeaponRailgun(rarity, isSide, isNight, time, fireLevel);
                else if (cat === 'vulcan')   drawWeaponVulcan(rarity, isSide, isNight, time, fireLevel);
                else if (cat === 'aa')       drawWeaponAA(rarity, isSide, isNight, time, fireLevel);
                else if (cat === 'torpedo')  drawWeaponTorpedo(rarity, isSide, isNight, time, fireLevel);
                else if (cat === 'howitzer') drawWeaponHowitzer(rarity, isSide, isNight, time, fireLevel);
                else if (cat === 'missile')  drawWeaponMissile(rarity, isSide, isNight, time, fireLevel);
                else if (cat === 'beam')     drawWeaponBeam(rarity, isSide, isNight, time, fireLevel);
            }

            function drawHeavyShell(tier) {
                const isWash = tier === 5; // 400mm 2A3試作弾風 / 280mm W9・W19風
                const L = isWash ? 24 : 18;
                const H = isWash ? 8.0 : 6.0;

                // 細い実弾排気・熱気テール（短め）
                ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
                ctx.lineWidth = isWash ? 2.2 : 1.6;
                ctx.beginPath();
                ctx.moveTo(-L * 0.5, 0);
                ctx.lineTo(-L * 0.95, 0);
                ctx.stroke();

                if (isWash) {
                    // 4枚小型鋼製尾翼
                    ctx.fillStyle = '#334155';
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 0.7;
                    ctx.beginPath();
                    ctx.moveTo(-L * 0.45, -H * 0.42);
                    ctx.lineTo(-L * 0.62, -H * 0.88);
                    ctx.lineTo(-L * 0.25, -H * 0.44);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.beginPath();
                    ctx.moveTo(-L * 0.45, H * 0.42);
                    ctx.lineTo(-L * 0.62, H * 0.88);
                    ctx.lineTo(-L * 0.25, H * 0.44);
                    ctx.closePath(); ctx.fill(); ctx.stroke();

                    // 灰白×スレート実験弾体
                    const g = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
                    g.addColorStop(0, '#e2e8f0');
                    g.addColorStop(0.5, '#94a3b8');
                    g.addColorStop(1, '#334155');
                    ctx.fillStyle = g;
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    ctx.moveTo(-L * 0.48, -H * 0.45);
                    ctx.lineTo(L * 0.14, -H * 0.46);
                    ctx.quadraticCurveTo(L * 0.42, -H * 0.36, L * 0.54, 0);
                    ctx.quadraticCurveTo(L * 0.42, H * 0.36, L * 0.14, H * 0.46);
                    ctx.lineTo(-L * 0.48, H * 0.45);
                    ctx.closePath();
                    ctx.fill(); ctx.stroke();

                    // 国際オレンジ計測帯
                    ctx.fillStyle = '#c2410c';
                    ctx.fillRect(L * 0.08, -H * 0.44, 3.2, H * 0.88);
                    // 白黒光学チェック帯
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(-L * 0.14, -H * 0.44, 2.2, H * 0.44);
                    ctx.fillRect(-L * 0.14 + 2.2, 0, 2.2, H * 0.44);
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(-L * 0.14 + 2.2, -H * 0.44, 2.2, H * 0.44);
                    ctx.fillRect(-L * 0.14, 0, 2.2, H * 0.44);
                    // 鋼鉄フランジ＆アルミ信管
                    ctx.fillStyle = '#475569';
                    ctx.fillRect(-L * 0.32, -H * 0.49, 2.2, H * 0.98);
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillRect(L * 0.50, -0.9, 3.0, 1.8);
                } else {
                    // M65 280mm: オリーブドラブ鍛造鋼体
                    const g = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
                    g.addColorStop(0, '#6b7561');
                    g.addColorStop(0.45, '#4b5545');
                    g.addColorStop(1, '#272c24');
                    ctx.fillStyle = g;
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 0.85;
                    ctx.beginPath();
                    ctx.moveTo(-L * 0.48, -H * 0.45);
                    ctx.lineTo(L * 0.14, -H * 0.45);
                    ctx.quadraticCurveTo(L * 0.42, -H * 0.34, L * 0.54, 0);
                    ctx.quadraticCurveTo(L * 0.42, H * 0.34, L * 0.14, H * 0.45);
                    ctx.lineTo(-L * 0.48, H * 0.45);
                    ctx.closePath();
                    ctx.fill(); ctx.stroke();

                    // 二重銅駆動帯
                    ctx.fillStyle = '#b45309';
                    ctx.fillRect(-L * 0.36, -H * 0.44, 1.7, H * 0.88);
                    ctx.fillRect(-L * 0.24, -H * 0.44, 1.7, H * 0.88);
                    // 控えめな黒黄識別帯
                    ctx.fillStyle = '#a16207';
                    ctx.fillRect(L * 0.04, -H * 0.43, 2.8, H * 0.86);
                    ctx.fillStyle = '#1c1917';
                    ctx.fillRect(L * 0.04, -H * 0.10, 2.8, H * 0.20);
                    // 削り出しアルミ信管
                    ctx.fillStyle = '#94a3b8';
                    ctx.beginPath();
                    ctx.moveTo(L * 0.40, -H * 0.26);
                    ctx.lineTo(L * 0.58, 0);
                    ctx.lineTo(L * 0.40, H * 0.26);
                    ctx.closePath();
                    ctx.fill();
                }
            }

            function drawProjectileSprite(cat, tier) {
                if (cat === 'howitzer') {
                    if (tier >= 4) { drawHeavyShell(tier); return; }
                    const L = 12 + tier * 2;
                    const H = 4.4 + tier * 0.4;
                    ctx.strokeStyle = 'rgba(203, 213, 225, 0.3)';
                    ctx.lineWidth = 1.3;
                    ctx.beginPath(); ctx.moveTo(-L * 0.5, 0); ctx.lineTo(-L * 0.9, 0); ctx.stroke();

                    if (tier === 3) {
                        // ゲイ・ボルグ: ガンメタル×暗赤帯 AP貫通弾
                        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        ctx.moveTo(-9, -2.0); ctx.lineTo(-11, -4.4); ctx.lineTo(-4, -2.2);
                        ctx.lineTo(5, -2.2); ctx.lineTo(13, 0); ctx.lineTo(5, 2.2);
                        ctx.lineTo(-4, 2.2); ctx.lineTo(-11, 4.4); ctx.lineTo(-9, 2.0);
                        ctx.closePath(); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = '#9f1239'; ctx.fillRect(0, -2.0, 2.5, 4.0);
                    } else {
                        const bodyCol = tier === 0 ? '#525c4c' : (tier === 1 ? '#576473' : '#3a4959');
                        const bandCol = tier === 0 ? '#b45309' : (tier === 1 ? '#0f766e' : '#0284c7');
                        ctx.fillStyle = bodyCol; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        ctx.moveTo(-L * 0.48, -H * 0.46);
                        ctx.lineTo(L * 0.14, -H * 0.46);
                        ctx.quadraticCurveTo(L * 0.42, -H * 0.32, L * 0.52, 0);
                        ctx.quadraticCurveTo(L * 0.42, H * 0.32, L * 0.14, H * 0.46);
                        ctx.lineTo(-L * 0.48, H * 0.46);
                        ctx.closePath(); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = bandCol; ctx.fillRect(-L * 0.16, -H * 0.44, 2.2, H * 0.88);
                        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(L * 0.36, -0.8, 2.2, 1.6);
                    }
                    return;
                }

                if (cat === 'railgun') {
                    // 小型タングステン超高速ダーツ（控えめな白熱芯）
                    const len = 14 + tier * 2.2;
                    const streakCol = ['#c2410c', '#d97706', '#0284c7', '#be123c', '#ca8a04'][Math.min(4, tier)];
                    ctx.strokeStyle = streakCol;
                    ctx.globalAlpha = 0.55;
                    ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.moveTo(-len * 0.9, 0); ctx.lineTo(len * 0.2, 0); ctx.stroke();
                    ctx.globalAlpha = 1.0;

                    ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.7;
                    ctx.beginPath();
                    ctx.moveTo(-len * 0.42, -1.6);
                    ctx.lineTo(len * 0.25, -1.3);
                    ctx.lineTo(len * 0.58, 0);
                    ctx.lineTo(len * 0.25, 1.3);
                    ctx.lineTo(-len * 0.42, 1.6);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    if (tier >= 2) {
                        ctx.fillStyle = '#cbd5e1';
                        ctx.beginPath();
                        ctx.moveTo(-len * 0.42, -1.6); ctx.lineTo(-len * 0.58, -3.5); ctx.lineTo(-len * 0.2, -1.5);
                        ctx.closePath(); ctx.fill();
                        ctx.beginPath();
                        ctx.moveTo(-len * 0.42, 1.6); ctx.lineTo(-len * 0.58, 3.5); ctx.lineTo(-len * 0.2, 1.5);
                        ctx.closePath(); ctx.fill();
                    }
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(len * 0.1, -0.5, len * 0.35, 1.0);
                    return;
                }

                if (cat === 'vulcan') {
                    if (tier === 5) {
                        // コードゼロ: 黒鋼劣化ウランAPFSDS（極細黄白曳光）
                        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)'; ctx.lineWidth = 1.2;
                        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-2, 0); ctx.stroke();
                        ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#71717a'; ctx.lineWidth = 0.6;
                        ctx.beginPath();
                        ctx.moveTo(-7, -3.0); ctx.lineTo(-3, -1.1); ctx.lineTo(10, 0); ctx.lineTo(-3, 1.1); ctx.lineTo(-7, 3.0); ctx.lineTo(-5, 0);
                        ctx.closePath(); ctx.fill(); ctx.stroke();
                    } else if (tier === 4) {
                        // 404mm 小型鋼弾
                        ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)'; ctx.lineWidth = 1.6;
                        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-3, 0); ctx.stroke();
                        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.7;
                        ctx.beginPath();
                        ctx.moveTo(-6, -2.5); ctx.lineTo(3, -2.5); ctx.lineTo(9, 0); ctx.lineTo(3, 2.5); ctx.lineTo(-6, 2.5);
                        ctx.closePath(); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = '#b45309'; ctx.fillRect(-3.5, -2.3, 1.6, 4.6);
                    } else {
                        // 標準実弾トレーサー
                        const tc = ['#d97706', '#059669', '#0284c7', '#7e22ce'][tier];
                        ctx.strokeStyle = tc; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.4;
                        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(2, 0); ctx.stroke();
                        ctx.globalAlpha = 1;
                        ctx.fillStyle = '#e5e7eb'; ctx.fillRect(-1, -0.8, 5, 1.6);
                    }
                    return;
                }

                if (cat === 'aa') {
                    const band = ['#92400e', '#0f766e', '#0369a1', '#6b21a8', '#a16207', '#be123c'][tier];
                    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)'; ctx.lineWidth = 1.1;
                    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-3, 0); ctx.stroke();
                    ctx.fillStyle = tier === 4 ? '#1e293b' : '#94a3b8';
                    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.7;
                    ctx.beginPath();
                    ctx.moveTo(-5, -1.8); ctx.lineTo(4, -1.5); ctx.lineTo(9.5, 0); ctx.lineTo(4, 1.5); ctx.lineTo(-5, 1.8);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = band; ctx.fillRect(0, -1.5, 2.0, 3.0);
                    if (tier === 5) {
                        ctx.fillStyle = '#475569';
                        ctx.beginPath(); ctx.moveTo(-2.5, -1.6); ctx.lineTo(-6, -4.4); ctx.lineTo(0, -1.6); ctx.closePath(); ctx.fill();
                        ctx.beginPath(); ctx.moveTo(-2.5, 1.6); ctx.lineTo(-6, 4.4); ctx.lineTo(0, 1.6); ctx.closePath(); ctx.fill();
                    }
                    return;
                }

                if (cat === 'torpedo') {
                    if (tier === 5) {
                        // 軌道運動弾体（神の杖型タングステンロッド）
                        ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        ctx.moveTo(-11, -2.0); ctx.lineTo(7, -1.8); ctx.lineTo(14, 0); ctx.lineTo(7, 1.8); ctx.lineTo(-11, 2.0);
                        ctx.closePath(); ctx.fill(); ctx.stroke();
                        ctx.fillStyle = '#0284c7'; ctx.fillRect(-1, -1.8, 2.4, 3.6);
                        ctx.fillStyle = '#b45309'; ctx.fillRect(-9, -2.8, 3.2, 5.6);
                        return;
                    }
                    // 重量魚雷（マット軍用塗装）
                    const body = tier === 4 ? '#18181b' : (tier === 3 ? '#4c1d1d' : (tier === 2 ? '#1e3a5f' : '#475569'));
                    const trim = ['#94a3b8', '#0d9488', '#38bdf8', '#b45309', '#ca8a04'][tier];
                    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)'; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-16, 0); ctx.stroke();
                    ctx.fillStyle = body; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.8;
                    ctx.beginPath(); ctx.roundRect(-8, -2.7, 16, 5.4, 2.5); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = trim; ctx.fillRect(2, -2.4, 2.4, 4.8);
                    ctx.fillStyle = '#111827'; ctx.fillRect(-9.2, -3.2, 1.6, 6.4);
                    return;
                }

                if (cat === 'missile') {
                    // 軍用誘導ミサイル（細身実弾）
                    const nose = ['#991b1b', '#065f46', '#a16207', '#4c1d95', '#b45309', '#312e81'][tier];
                    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)'; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-14, 0); ctx.stroke();
                    ctx.fillStyle = tier >= 4 ? '#475569' : '#cbd5e1';
                    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.7;
                    ctx.fillRect(-7, -1.9, 11, 3.8); ctx.strokeRect(-7, -1.9, 11, 3.8);
                    ctx.fillStyle = nose;
                    ctx.beginPath(); ctx.moveTo(4, -2.0); ctx.lineTo(10, 0); ctx.lineTo(4, 2.0); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = '#334155';
                    ctx.beginPath(); ctx.moveTo(-6, -1.9); ctx.lineTo(-9, -4.6); ctx.lineTo(-3, -1.9); ctx.closePath(); ctx.fill();
                    ctx.beginPath(); ctx.moveTo(-6, 1.9); ctx.lineTo(-9, 4.6); ctx.lineTo(-3, 1.9); ctx.closePath(); ctx.fill();
                    return;
                }

                // beam（ギャラリーでは極細収束熱線条を表示）
                const bCols = ['#ea580c', '#059669', '#0284c7', '#9333ea', '#ca8a04', '#0ea5e9'];
                ctx.save();
                ctx.strokeStyle = bCols[tier];
                ctx.lineWidth = tier === 4 ? 3.2 : 2.2;
                ctx.beginPath();
                if (tier === 5) {
                    ctx.moveTo(-18, 1); ctx.lineTo(-7, -3.5); ctx.lineTo(1, 2.8); ctx.lineTo(9, -2.5); ctx.lineTo(18, 0);
                } else {
                    ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
                }
                ctx.stroke();
                ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 0.9;
                ctx.stroke();
                ctx.restore();
            }
            // [EXT:PROJECTILES:END]

            // [EXT:FX:BEGIN]
            // ============================================================
            // MODULE 05: 銃口座標計算・排煙・硬派着弾FX
            // 依存変数: ctx, SLOTS, state.panX/panY/direction/speed/paused
            //           fxParticles, dustPlumes, shockwaves, beamFX,
            //           orbitalStrikes, projectiles, smokeParticles
            // ============================================================

    function renderTrain(ctx2, opts) {
        if (!ctx2 || typeof ctx2.save !== 'function') return;
        const o = opts || {};
        ctx = ctx2;
        wheelAngle = Number(o.wheelAngle) || 0;
        timeGlobal = Number(o.time) || 0;
        isNightGlobal = !!o.isNight;
        const pal = getPalette(isNightGlobal);
        const scale = Number(o.scale) || 0.16;
        const anchorX = Number(o.anchorX) || 0;
        const railY = Number(o.railY) || 0;
        ctx.save();
        ctx.translate(anchorX, railY);
        ctx.scale(scale, scale);
        if (o.showTrailing !== false) {
            drawTrailingCar(-730, 182, 2, pal);
            drawTrailingCar(-538, 182, 1, pal);
            drawTrailingCar(-340, 194, 0, pal);
        }
        drawLocomotive(pal, isNightGlobal);
        const slotsArr = Array.isArray(o.slots) ? o.slots : [];
        const recoil = Array.isArray(o.recoil) ? o.recoil : [];
        for (let i = 0; i < SLOTS.length; i++) {
            const eq = slotsArr[i];
            if (!eq || !eq.cat) continue;
            const s = SLOTS[i];
            ctx.save();
            ctx.translate(s.lx, s.ly);
            ctx.scale(s.scale, s.scale);
            drawWeaponModel(
                eq.cat,
                Math.max(0, Math.min(5, Number(eq.rarity) || 0)),
                s.isSide,
                isNightGlobal,
                timeGlobal,
                Math.max(0, Math.min(1, Number(recoil[i]) || 0))
            );
            ctx.restore();
        }
        ctx.restore();
        ctx = null;
    }

    function renderWeaponIcon(canvas, cat, rarity) {
        if (!canvas || typeof canvas.getContext !== 'function') return;
        const c = canvas.getContext('2d');
        if (!c) return;
        const k = 3;
        const W = 64, H = 34;
        if (canvas.width !== W * k) { canvas.width = W * k; canvas.height = H * k; }
        c.setTransform(k, 0, 0, k, 0, 0);
        c.clearRect(0, 0, W, H);
        if (!cat) return;
        ctx = c;
        timeGlobal = 0;
        isNightGlobal = true;
        const r = Math.max(0, Math.min(5, Number(rarity) || 0));
        const scale = cat === 'railgun' ? 0.33 : (cat === 'howitzer' ? 0.35 : 0.42);
        c.save();
        c.translate(8, H * 0.72);
        c.scale(scale, scale);
        drawWeaponModel(cat, r, false, isNightGlobal, 0, 0);
        c.restore();
        ctx = null;
    }

    function renderProjectile(ctx2, cat, tier) {
        if (!ctx2 || typeof ctx2.save !== 'function' || !cat) return;
        ctx = ctx2;
        drawProjectileSprite(cat, Math.max(0, Math.min(5, Number(tier) || 0)));
        ctx = null;
    }

    return { renderTrain, renderWeaponIcon, drawWeaponModel, renderProjectile };
})();
