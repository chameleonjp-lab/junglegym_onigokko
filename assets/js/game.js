    (function () {
      'use strict';

      const language = window.JungleLanguage;
      const { t } = language;
      const ranking = window.JungleRanking;
      const GAME_URL = document.querySelector('link[rel="canonical"]').href;
      const PLAYER_NAME_KEY = 'jungle_gym_tag_player_name';
      const MUTE_KEY = 'jungle_gym_tag_muted_v1';
      const MAX_MOVEMENT_STEP = 0.05;
      let roundFrameTime = 0;

      function openXPost(message, locale = 'ja') {
        const intent = new URL('https://x.com/intent/tweet');
        intent.searchParams.set('text', message);
        intent.searchParams.set('url', GAME_URL);
        if (locale === 'ja') intent.searchParams.set('hashtags', 'ジャングルジム鬼ごっこ');
        window.open(intent.href, '_blank', 'noopener,noreferrer');
      }

      const languageSelect = document.getElementById('language-select');
      const rankingLink = document.getElementById('ranking-link');
      const homePlayCount = document.getElementById('home-play-count');
      let resultShare = null;
      const resultShareButton = document.getElementById('result-x-post');
      const resultShareStatus = document.getElementById('result-share-status');
      const shareMessages = {
        ja: ['画像を保存しました。Xの投稿画面で添付してください。','画像生成に失敗しました。もう一度お試しください。'],
        en: ['Image saved. Attach it in the X composer.','Could not create the image. Try again.'],
        es: ['Imagen guardada. Adjunta la imagen en X.','No se pudo crear la imagen. Inténtalo de nuevo.'],
        'pt-BR': ['Imagem salva. Anexe-a no X.','Não foi possível criar a imagem. Tente novamente.'],
        'zh-Hans': ['图片已保存，请在 X 发帖时添加。','无法生成图片，请重试。'],
        fr: ['Image enregistrée. Joignez-la à votre publication X.','Création de l’image impossible. Réessayez.'],
        de: ['Bild gespeichert. Hänge es in X an.','Bild konnte nicht erstellt werden. Versuche es erneut.'],
        ko: ['이미지를 저장했습니다. X 게시물에 첨부하세요.','이미지를 만들지 못했습니다. 다시 시도하세요.'],
        ru: ['Изображение сохранено. Прикрепите его в X.','Не удалось создать изображение. Повторите попытку.'],
        it: ['Immagine salvata. Allegala nel post su X.','Impossibile creare l’immagine. Riprova.'],
        'zh-Hant': ['圖片已儲存，請在 X 發文時附上。','無法產生圖片，請再試一次。'],
        id: ['Gambar disimpan. Lampirkan di X.','Gagal membuat gambar. Coba lagi.'],
        tr: ['Görsel kaydedildi. X gönderine ekle.','Görsel oluşturulamadı. Tekrar dene.'],
        vi: ['Đã lưu ảnh. Hãy đính kèm ảnh trong X.','Không thể tạo ảnh. Hãy thử lại.'],
        th: ['บันทึกภาพแล้ว แนบภาพในโพสต์บน X','สร้างภาพไม่ได้ โปรดลองอีกครั้ง']
      };
      const shareRetry = {
        ja: '共有できませんでした。もう一度押すと画像を保存してXを開きます。',
        en: 'Sharing failed. Tap again to save the image and open X.',
        es: 'No se pudo compartir. Pulsa otra vez para guardar la imagen y abrir X.',
        'pt-BR': 'Não foi possível compartilhar. Toque novamente para salvar e abrir o X.',
        'zh-Hans': '无法分享。再点一次可保存图片并打开 X。',
        fr: 'Échec du partage. Touchez de nouveau pour enregistrer l’image et ouvrir X.',
        de: 'Teilen fehlgeschlagen. Erneut tippen, um das Bild zu speichern und X zu öffnen.',
        ko: '공유하지 못했습니다. 다시 누르면 이미지를 저장하고 X를 엽니다.',
        ru: 'Не удалось поделиться. Нажмите ещё раз, чтобы сохранить изображение и открыть X.',
        it: 'Condivisione non riuscita. Tocca di nuovo per salvare l’immagine e aprire X.',
        'zh-Hant': '無法分享。再按一次即可儲存圖片並開啟 X。',
        id: 'Gagal membagikan. Ketuk lagi untuk menyimpan gambar dan membuka X.',
        tr: 'Paylaşılamadı. Görseli kaydedip X’i açmak için tekrar dokun.',
        vi: 'Không thể chia sẻ. Nhấn lại để lưu ảnh và mở X.',
        th: 'แชร์ไม่สำเร็จ แตะอีกครั้งเพื่อบันทึกภาพและเปิด X'
      };

      function resetResultShare() {
        resultShare = null;
        resultShareStatus.textContent = '';
        resultShareButton.disabled = false;
        resultShareButton.removeAttribute('aria-busy');
      }

      function captureResultShare() {
        const read = id => document.getElementById(id).textContent.trim();
        const stat = id => {
          const value = document.getElementById(id);
          return [value.previousElementSibling.textContent.trim(), value.textContent.trim()];
        };
        const badge = document.getElementById('result-badge');
        return {
          locale: language.current,
          title: t('title'),
          mode: t(state.difficulty),
          badge: badge.textContent,
          won: badge.classList.contains('win'),
          rankLabel: t('rankTitle'),
          rank: read('res-rank-title'),
          stats: ['res-score','res-best','res-escape-time','res-oni-time','res-tags','res-outside'].map(stat),
          legacy: document.getElementById('res-legacy-best').hidden ? '' : read('res-legacy-best')
        };
      }

      async function makeResultImage(view) {
        if (document.fonts?.ready) await document.fonts.ready;
        const canvas = document.createElement('canvas');
        canvas.width = 840;
        canvas.height = 940;
        canvas.lang = view.locale;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('2D canvas unavailable');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const box = (x, y, w, h, radius, fill, stroke) => {
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, radius);
          ctx.fillStyle = fill;
          ctx.fill();
          if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        };
        const label = (value, x, y, size, width, color, weight = 800) => {
          const font = n => `${weight} ${n}px system-ui, "Hiragino Sans", "Yu Gothic", sans-serif`;
          ctx.font = font(size);
          while (size > 13 && ctx.measureText(value).width > width) ctx.font = font(--size);
          ctx.fillStyle = color;
          ctx.fillText(value, x, y, width);
        };
        // Stylize the real blue/white gym bars, sky and grass from the scene palette.
        // No other player's name or live gameplay frame is copied into the share image.
        const bg = ctx.createLinearGradient(0, 0, 840, 940);
        bg.addColorStop(0, '#8fd3fe');
        bg.addColorStop(1, '#7bc96f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 840, 940);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
        ctx.fillRect(0, 0, 840, 940);
        ctx.strokeStyle = '#8ebbf5';
        ctx.lineWidth = 5;
        ctx.globalAlpha = 0.55;
        for (let k = -800; k < 1500; k += 74) {
          ctx.beginPath();
          ctx.moveTo(k, 0); ctx.lineTo(k+700, 940);
          ctx.moveTo(0,k); ctx.lineTo(840,k-560);
          ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.shadowColor = '#02061788';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 9;
        box(38, 38, 764, 864, 38, '#ffffff');
        ctx.restore();
        box(38, 38, 764, 864, 38, '#ffffff');
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(38, 38, 764, 864, 38);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.restore();

        box(89, 76, 662, 53, 26, view.won ? '#dcfce7' : '#fee2e2');
        label(view.badge, 420, 104, 29, 615, view.won ? '#15803d' : '#b91c1c');
        label(view.title, 420, 185, 48, 672, '#0f172a', 900);
        label(view.mode, 420, 234, 26, 650, '#475569');

        const gold = ctx.createLinearGradient(74, 269, 766, 383);
        gold.addColorStop(0, '#fef9c3');
        gold.addColorStop(1, '#fde047');
        box(75, 270, 690, 118, 24, gold, '#eab308');
        label(view.rankLabel, 420, 298, 23, 650, '#854d0e');
        label(view.rank, 420, 348, 44, 650, '#713f12', 900);

        // The real result presents the current and best scores in paired tiles,
        // followed by the two time tiles and then tags/outside data.
        view.stats.forEach(([key, value], i) => {
          const x = i % 2 ? 430 : 75;
          const y = i < 2 ? 411 : i < 4 ? 566 : 697;
          const height = i < 2 ? 142 : 117;
          box(x, y, 335, height, 22, '#f8fafc', '#e2e8f0');
          ctx.font = '700 19px system-ui, "Hiragino Sans", "Yu Gothic", sans-serif';
          let wrap = null;
          if (ctx.measureText(key).width > 297) {
            const all = Array.from(key);
            const middle = Math.floor(all.length / 2);
            const breaks = all.map((ch,j) => ch === ' ' ? j : -1).filter(j => j > 0)
              .sort((a,b) => Math.abs(a-middle)-Math.abs(b-middle));
            const candidates = [...breaks, middle];
            for (const at of candidates) {
              const parts = [all.slice(0,at).join('').trim(), all.slice(at).join('').trim()];
              if (parts.every(part => ctx.measureText(part).width <= 297)) { wrap = parts; break; }
            }
            if (!wrap) wrap = [all.slice(0,middle).join('').trim(), all.slice(middle).join('').trim()];
          }
          if (wrap) {
            label(wrap[0], x + 167.5, y + 22, 19, 297, '#64748b', 700);
            label(wrap[1], x + 167.5, y + 43, 19, 297, '#64748b', 700);
          } else {
            label(key, x + 167.5, y + (i < 2 ? 31 : 27), i < 2 ? 25 : 23, 297, '#64748b', 700);
          }
          label(value, x + 167.5, y + (i < 2 ? 91 : wrap ? 81 : 74), i === 0 ? 69 : i === 1 ? 53 : 38, 297, '#0f172a', 900);
        });
        if (view.legacy) {
          label(view.legacy, 420, 849, 23, 668, '#64748b', 700);
        }
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('PNG encoding failed');
        return new File([blob], 'junglegym-onigokko-result.png', { type: 'image/png' });
      }

      function prepareResultShare(view = captureResultShare()) {
        const entry = {
          view,
          text: [`${view.title} · ${view.mode}`, view.badge, view.rank, view.stats[0].join(' ')].join('\n')
        };
        resultShare = entry;
        resultShareStatus.textContent = '';
        resultShareButton.disabled = true;
        resultShareButton.setAttribute('aria-busy', 'true');
        entry.pending = makeResultImage(view).then(file => {
          if (resultShare === entry) entry.file = file;
        }, () => {
          if (resultShare === entry) resultShareStatus.textContent = (shareMessages[view.locale] || shareMessages.en)[1];
        }).finally(() => {
          if (resultShare === entry) {
            resultShareButton.disabled = false;
            resultShareButton.removeAttribute('aria-busy');
          }
        });
      }

      function downloadResultAndOpenX(entry) {
        if (resultShare !== entry || state.phase !== 'result') return;
        const objectUrl = URL.createObjectURL(entry.file);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = entry.file.name;
        document.body.append(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
        resultShareStatus.textContent = (shareMessages[entry.view.locale] || shareMessages.en)[0];
        openXPost(entry.text, entry.view.locale);
      }

      document.getElementById('home-x-post').addEventListener('click', () => openXPost(t('sharePrompt')));
      resultShareButton.addEventListener('click', async () => {
        if (state.phase !== 'result' || !resultShare) return;
        const entry = resultShare;
        if (!entry.file) {
          prepareResultShare(entry.view);
          return;
        }
        const payload = { files: [entry.file], text: entry.text, url: GAME_URL };
        try {
          if (!entry.nativeFailed && navigator.share && navigator.canShare?.(payload)) {
            await navigator.share(payload);
            return;
          }
        } catch (error) {
          if (error?.name !== 'AbortError' && resultShare === entry) {
            // Share activation may be consumed. Retry fallback in a fresh tap.
            entry.nativeFailed = true;
            resultShareStatus.textContent = shareRetry[entry.view.locale] || shareRetry.en;
          }
          return;
        }
        downloadResultAndOpenX(entry);
      });

      function rankingHref(mode = 'normal') {
        const url = new URL(rankingLink.href);
        url.searchParams.set('difficulty', mode);
        if (language.current === 'ja') url.searchParams.delete('lang');
        else url.searchParams.set('lang', language.current);
        return url.href;
      }

      async function updatePlayCount() {
        try {
          const [stats] = await ranking.stats();
          if (!Number.isSafeInteger(stats.total_play_count) || stats.total_play_count < 0) return;
          const total = Math.max(stats.total_play_count, Number(homePlayCount.dataset.count || 0));
          homePlayCount.dataset.count = total;
          homePlayCount.textContent = new Intl.NumberFormat(language.current).format(total);
        } catch (error) {}
      }

      languageSelect.addEventListener('change', () => {
        language.set(languageSelect.value);
        rankingLink.href = rankingHref(state.difficulty);
        updatePlayCount();
      });
      rankingLink.href = rankingHref();
      updatePlayCount();

      // ============================================================
      // 1. Audio Engine (Web Audio API: 難易度別BGM + 充実SE)
      // ============================================================
      const AudioSys = {
        ctx: null,
        muted: false,
        bgmVol: 0.7,
        seVol: 0.8,
        bgmTimer: null,
        bgmStep: 0,
        bgmTrack: 'normal',
        tracks: {
          normal: {
            stepMs: 190,
            lead: [523.25, 0, 659.25, 783.99, 659.25, 587.33, 523.25, 0, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 0],
            bass: [130.81, 0, 196.00, 0, 146.83, 0, 196.00, 0, 174.61, 0, 196.00, 0, 146.83, 164.81, 196.00, 0],
            leadType: 'triangle',
            bassType: 'sine'
          },
          hard: {
            stepMs: 155,
            lead: [440, 523.25, 659.25, 0, 587.33, 523.25, 493.88, 440, 392, 440, 523.25, 659.25, 783.99, 659.25, 587.33, 493.88],
            bass: [110, 110, 0, 110, 98, 98, 0, 98, 87.31, 87.31, 0, 87.31, 98, 110, 123.47, 0],
            leadType: 'square',
            bassType: 'triangle'
          },
          oni_hard: {
            stepMs: 125,
            lead: [329.63, 0, 392, 440, 466.16, 440, 392, 329.63, 659.25, 0, 587.33, 523.25, 493.88, 440, 392, 329.63],
            bass: [82.41, 164.81, 82.41, 164.81, 98, 196, 98, 196, 110, 220, 110, 220, 98, 196, 92.5, 185],
            leadType: 'sawtooth',
            bassType: 'sawtooth'
          }
        },
        initSaved() {
          try {
            const bgm = parseFloat(localStorage.getItem('jungle_gym_tag_bgm_v1'));
            const effects = parseFloat(localStorage.getItem('jungle_gym_tag_se_v1'));
            if (Number.isFinite(bgm)) this.bgmVol = Math.min(1, Math.max(0, bgm));
            if (Number.isFinite(effects)) this.seVol = Math.min(1, Math.max(0, effects));
            this.muted = localStorage.getItem(MUTE_KEY) === 'true';
          } catch (e) {}
        },
        ensure() {
          if (this.muted) return;
          if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            try {
              if (AC) this.ctx = new AC();
            } catch (error) {
              return;
            }
          }
          if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
            this.ctx.resume().catch(() => {});
          }
        },
        tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, isBgm = false) {
          if (this.muted || !this.ctx || freq <= 0) return;
          const mult = isBgm ? this.bgmVol : this.seVol;
          const finalVol = vol * mult;
          if (finalVol <= 0.001) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now);
          if (slideTo !== null && slideTo > 0) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
          }
          gain.gain.setValueAtTime(finalVol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + dur + 0.02);
        },
        startBgm(diffKey) {
          this.stopBgm();
          this.ensure();
          if (this.muted || !this.ctx) return;
          this.bgmTrack = this.tracks[diffKey] ? diffKey : 'normal';
          this.bgmStep = 0;
          const tr = this.tracks[this.bgmTrack];
          const stepMs = (typeof IS_MOBILE !== 'undefined' && IS_MOBILE) ? Math.max(165, tr.stepMs) : tr.stepMs;
          this.bgmTimer = setInterval(() => {
            if (this.muted || this.bgmVol <= 0.01) return;
            const idx = this.bgmStep % tr.lead.length;
            const lf = tr.lead[idx];
            const bf = tr.bass[idx];
            if (lf > 0) this.tone(lf, tr.stepMs / 1000 * 0.85, tr.leadType, 0.042, null, true);
            if (bf > 0) this.tone(bf, tr.stepMs / 1000 * 0.9, tr.bassType, 0.05, null, true);
            this.bgmStep++;
          }, stepMs);
        },
        stopBgm() {
          if (this.bgmTimer) {
            clearInterval(this.bgmTimer);
            this.bgmTimer = null;
          }
        },
        playButton() {
          this.tone(660, 0.05, 'sine', 0.08, 880);
        },
        playFootstep(crawling = false) {
          this.tone(crawling ? 210 : 165, 0.04, 'triangle', 0.045, crawling ? 150 : 110);
        },
        playCrawlToggle(toCrawl) {
          this.tone(toCrawl ? 380 : 250, 0.07, 'sine', 0.06, toCrawl ? 220 : 420);
        },
        playClimb() {
          this.tone(420 + Math.random() * 140, 0.06, 'triangle', 0.075, 580);
        },
        playReach() {
          this.tone(260, 0.16, 'sawtooth', 0.11, 680);
          setTimeout(() => this.tone(520, 0.08, 'triangle', 0.07, 780), 60);
        },
        playSpeechPop() {
          this.tone(720 + Math.random() * 140, 0.045, 'sine', 0.032, 920);
        },
        playOutsideWarn() {
          this.tone(220, 0.11, 'sawtooth', 0.1, 160);
          setTimeout(() => this.tone(180, 0.14, 'sawtooth', 0.1, 130), 110);
        },
        playBlocked() {
          this.tone(190, 0.08, 'square', 0.09, 140);
          setTimeout(() => this.tone(150, 0.1, 'square', 0.09, 110), 80);
        },
        playImmuneEnd() {
          this.tone(587, 0.08, 'sine', 0.09, 880);
          setTimeout(() => this.tone(880, 0.12, 'sine', 0.09), 70);
        },
        playTagSuccess() {
          this.tone(523.25, 0.09, 'triangle', 0.16);
          setTimeout(() => this.tone(659.25, 0.09, 'triangle', 0.16), 65);
          setTimeout(() => this.tone(783.99, 0.18, 'triangle', 0.18), 130);
          setTimeout(() => this.tone(1046.5, 0.22, 'sine', 0.14), 210);
        },
        playCaught() {
          this.tone(360, 0.11, 'sawtooth', 0.15, 220);
          setTimeout(() => this.tone(220, 0.22, 'sawtooth', 0.15, 130), 100);
        },
        playStart() {
          this.tone(440, 0.08, 'sine', 0.13);
          setTimeout(() => this.tone(554, 0.08, 'sine', 0.13), 85);
          setTimeout(() => this.tone(659, 0.12, 'sine', 0.15), 170);
          setTimeout(() => this.tone(880, 0.2, 'triangle', 0.16), 255);
        },
        playFinish(win) {
          const notes = win ? [523, 659, 784, 1046, 1318] : [392, 349, 311, 261];
          notes.forEach((n, i) => {
            setTimeout(() => this.tone(n, 0.2, 'triangle', 0.14), i * 105);
          });
        },
        playTick(urgent = false) {
          this.tone(urgent ? 1046 : 880, 0.055, 'sine', urgent ? 0.1 : 0.07);
        }
      };
      AudioSys.initSaved();

      // ============================================================
      // 2. Game Constants & State
      // ============================================================
      const REACH_DURATION = 0.42;
      const ONI_HARD_REST_REACH = 0.65;
      const ONI_HARD_TAG_RANGE = 2.15;
      const MAX_TAG_HEIGHT_GAP = 1.0;

      const GYM = {
        cells: 4,          // 4x4 grid of cubes -> 5x5 poles
        levels: 4,         // 4 stories high -> 5 horizontal planes (Y=0..4)
        step: 1.75,        // distance between bars
        halfSpan: 3.5,     // 4 * 1.75 / 2
        maxY: 4 * 1.75,    // 7.0
        climbMargin: 0.5,  // unified margin for climbing & outside-ground check
        parkRadius: 9.2    // sandbox boundary
      };

      const DIFFICULTY = {
        normal:   { moveSpeed: 3.2, tagRange: 1.65, noTagBack: false, clearBonus: 30 },
        hard:     { moveSpeed: 3.5, tagRange: 1.75, noTagBack: false, clearBonus: 45 },
        oni_hard: { moveSpeed: 3.8, tagRange: 1.90, maxOniCount: 5, maxOutsideFalls: 4, noTagBack: true, clearBonus: 60 }
      };

      const SCORE = {
        minimum: 1,
        escapePerSecond: 2,
        oniPenaltyPerSecond: 1,
        outsidePenaltyPerSecond: 1,
        tag: 3,
        outsideEntryPenalty: 2,
        outsideGraceSeconds: 3
      };
      const BEST_SCORE_KEY = 'jungle_gym_tag_best_by_mode_v1';

      const RANK_TITLES = [
        [1, '🐣 見習いチャレンジャー'],
        [10, '🌱 ジムのたんけんか'],
        [20, '🐾 ハイハイルーキー'],
        [30, '👟 かけっこキッズ'],
        [45, '🐒 こざるクライマー'],
        [60, '🪜 てつぼうマスター'],
        [75, '💨 すりぬけ名人'],
        [90, '🦅 たかばのワシ'],
        [105, '⚡ スピードスター'],
        [125, '🥷 ジャングル忍者'],
        [145, '🌟 公園のヒーロー'],
        [165, '🔥 無敵の逃走王'],
        [185, '👑 ジムのチャンピオン'],
        [210, '🐉 空飛ぶドラゴン'],
        [235, '🏆 伝説の鬼ごっこ神'],
        [260, '🌈 宇宙一の大達人']
      ];

      const RUNNER_PHRASES = ["鬼さんこちら〜", "手の鳴る方へ〜", "つかまえてごらん！", "おそーい！", "届かないよ〜", "こっちだよ〜！", "べーだ！", "つかまらないもんね！", "まだまだだね！", "ぜんぜん平気〜", "おいで〜！", "捕まえられるかな？", "へたくそ〜！", "あっちだよ〜", "のんびりしすぎ！", "追いつけるかな〜？", "余裕だよ〜！", "もっと速く走って！", "ほらほら〜！", "ここだよここ！", "ざんねーん！", "惜しいっ！", "スカッ！", "あーあ、外した！", "今のはセーフ！", "タッチされないよ！", "逃げ切っちゃうぞ！", "勝ったな！", "楽勝〜！", "へっちゃらさ！", "やめて！", "こっち来ないで！", "ひゃー！", "うわっ近い！", "あぶなーい！", "ぎゃー！", "待って待って！", "来ないで〜！", "こわいよー！", "たすけてー！", "うわあああ！", "やばいやばい！", "にげろー！", "ちょっと待って！", "タイム！タイム！", "今のはなし！", "近いってば！", "ひぃぃっ！", "うそでしょ！？", "なんでこっち来るの！", "他の子追ってよ！", "僕じゃないよ！", "私ばっかり狙うな〜！", "しつこいよー！", "もうやだー！", "あっち行って！", "離れてー！", "ドキドキする！", "心臓バクバク！", "ギリギリ！", "セーフセーフ！", "ふぅ〜危なかった", "ひやっとした！", "うわっ後ろだ！", "囲まれた！？", "上まで登っちゃうぞ〜", "てっぺん到着！", "ハイハイで逃げろー！", "鉄棒くぐるぞ！", "落ちないでね〜", "高いところは任せて！", "下に降りるよ〜", "すり抜け大作戦！", "くぐって逃げる！", "上は気持ちいいな〜", "ジャングルジム最高！", "鉄棒つかまって！", "ここから飛べそう！", "登るの速いでしょ！", "下から来てる！？", "上から見下ろしちゃうぞ", "てっぺんは僕の陣地！", "真ん中を突っ切るぞ！", "グルグル作戦だ！", "迷路みたいだね！", "おサルさんみたいでしょ", "するする登れるよ！", "下にもぐっちゃうもんね", "鉄棒がひんやりする", "手がつかれちゃった", "もう一段上へ！", "ひょいっと移動！", "ここなら来れないでしょ", "端っこまで逃げるぞ", "ジムの外はダメだぞ〜", "地面に降りちゃダメ！", "高くてちょっとこわい", "見晴らしいいなぁ", "風がきもちいい！", "ジムの王様だ！", "わーい！", "たのしー！", "えへへ〜", "やったー！", "いくぞー！", "よーいどん！", "びゅーん！", "にんじゃみたいでしょ！", "シュタッ！", "サササッ！", "かくれんぼじゃないよ", "見つかっちゃった！", "バレた！？", "そっち行った！", "あっちに逃げよう", "作戦変更！", "フェイントだよ〜", "だまされたね！", "右と見せかけて左！", "左と見せかけて上！", "くるっとターン！", "よけちゃった！", "ヒラリとかわす！", "足が速いんだぞ！", "スポーツ万能なのだ", "まだまだ元気！", "全然つかれてないよ", "はぁはぁ…ちょっと休憩", "息切れしてきた〜", "あと何秒！？", "時間よ早く進め！", "逃げ切りたい！", "絶対鬼にならない！", "鬼はイヤだよ〜", "ツノ似合ってるよ！", "みんな逃げてー！", "こっち安全だよ！", "あそこに鬼がいるよ！", "気をつけてー！", "ナイス回避！", "公園さいこー！", "夕焼け前に勝つぞ！", "おやつの時間まで遊ぶ！", "ママ見てるかな？", "靴ひも大丈夫かな", "帽子飛ばされそう！", "汗かいちゃった！", "もう一回あそびたい！", "本気出しちゃうよ！", "ラストスパートだ！"];
      const SPEECH_INTERVALS_PC = [2, 3, 4];
      const SPEECH_INTERVALS_MOBILE = [5, 7, 9];

      function pickSpeechInterval() {
        const list = (typeof IS_MOBILE !== 'undefined' && IS_MOBILE) ? SPEECH_INTERVALS_MOBILE : SPEECH_INTERVALS_PC;
        return list[Math.floor(Math.random() * list.length)];
      }

      function pickRunnerPhrase(prevText) {
        const phrases = language.speech() || RUNNER_PHRASES;
        let next = phrases[Math.floor(Math.random() * phrases.length)];
        if (next === prevText) {
          next = phrases[(phrases.indexOf(next) + 1) % phrases.length];
        }
        return next;
      }

      function getDiffCfg() {
        return DIFFICULTY[state.difficulty] || DIFFICULTY.normal;
      }

      function getRankTitle(score) {
        for (let i = RANK_TITLES.length - 1; i > 0; i--) {
          const [minScore, title] = RANK_TITLES[i];
          if (score >= minScore) return language.rank(i) ?? title;
        }
        return language.rank(0) ?? RANK_TITLES[0][1];
      }

      function getDisplayedScore() {
        // Avoid losing a point to fractional-frame rounding at a whole-number score.
        return Math.floor(state.score + 1e-8);
      }

      const state = {
        phase: 'title', // 'title' | 'playing' | 'paused' | 'result'
        difficulty: 'normal',
        timeLeft: 120,
        elapsedTime: 0,
        lastTickSec: 120,
        score: SCORE.minimum,
        bestScores: {},
        previousBestScore: 0,
        rankingRun: null,
        rankingResult: null,
        legacyBestScore: 0,
        playerName: '',
        escapeTime: 0,
        oniTime: 0,
        outsideTime: 0,
        outsideCount: 0,
        outsideFalls: 0,
        wasOutsideGround: false,
        tagsLanded: 0,
        timesCaught: 0,
        tagLockTimer: 0, // brief grace period after any tag
        cameraYaw: 0,
        cameraSensitivity: 1.0,
        settingsReturnTo: 'title',
        cameraPitch: 0.36,
        climbSoundTimer: 0,
        stepSoundTimer: 0,
        wasCrawling: false,
        bannerTimer: 0,
        hudTimer: 0
      };

      try {
        state.previousBestScore = parseInt(localStorage.getItem('jungle_gym_tag_best_v2'), 10) || 0;
        const bests = JSON.parse(localStorage.getItem(BEST_SCORE_KEY));
        if (bests && typeof bests === 'object') state.bestScores = bests;
        state.legacyBestScore = parseInt(localStorage.getItem('jungle_gym_tag_best_v1'), 10) || 0;
        const savedSens = localStorage.getItem('jungle_gym_tag_sens_v1');
        if (savedSens) state.cameraSensitivity = Math.min(2.5, Math.max(0.4, parseFloat(savedSens) || 1.0));
      } catch (e) {}

      // Input state (normalized -1..1)
      const input = {
        leftX: 0,
        leftY: 0,
        mouseLeftX: 0,
        mouseLeftY: 0,
        mouseActive: false,
        rightX: 0,
        rightY: 0,
        keys: {}
      };

      // ============================================================
      // 3. Three.js Scene Setup (PC高画質 / スマホ超軽量 自動切替)
      // ============================================================
      const IS_MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 1 && Math.min(window.innerWidth, window.innerHeight) < 900);
      if (IS_MOBILE) {
        document.body.classList.add('mobile-lite');
      }

      const container = document.getElementById('game-container');
      const canvas = document.getElementById('game-canvas');
      const startOverlay = document.getElementById('start-overlay');
      const howtoOverlay = document.getElementById('howto-overlay');
      const startButton = document.getElementById('start-btn');

      function showFromTop(overlay) {
        overlay.classList.remove('hidden');
        overlay.querySelector('.modal-card').scrollTop = 0;
      }

      document.getElementById('open-howto-btn').addEventListener('click', () => {
        startOverlay.classList.add('hidden');
        howtoOverlay.classList.remove('hidden');
      });
      document.getElementById('close-howto-btn').addEventListener('click', () => {
        howtoOverlay.classList.add('hidden');
        showFromTop(startOverlay);
      });

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: !IS_MOBILE,
          powerPreference: 'high-performance'
        });
      } catch (error) {
        const status = document.getElementById('game-load-status');
        status.dataset.i18n = 'graphicsUnavailable';
        status.textContent = t('graphicsUnavailable');
        document.getElementById('open-settings-from-start-btn').disabled = true;
        return;
      }
      renderer.setPixelRatio(IS_MOBILE ? 1.0 : (window.devicePixelRatio || 1));
      renderer.shadowMap.enabled = !IS_MOBILE;
      if (!IS_MOBILE) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputEncoding = THREE.sRGBEncoding;

      // GC負荷ゼロのための再利用一時ベクトル
      const _tmpV1 = new THREE.Vector3();
      const _tmpV2 = new THREE.Vector3();
      const _tmpV3 = new THREE.Vector3();

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x8fd3fe);
      scene.fog = new THREE.Fog(0x8fd3fe, 22, 58);

      const camera = new THREE.PerspectiveCamera(IS_MOBILE ? 56 : 64, 1, 0.1, 120);

      // Lighting
      const hemiLight = new THREE.HemisphereLight(0xffffff, 0x7cb342, 0.78);
      hemiLight.position.set(0, 20, 0);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xfff8e7, 0.92);
      dirLight.position.set(10, 18, 12);
      dirLight.castShadow = !IS_MOBILE;
      if (!IS_MOBILE) {
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 2;
        dirLight.shadow.camera.far = 42;
        const d = 13;
        dirLight.shadow.camera.left = -d;
        dirLight.shadow.camera.right = d;
        dirLight.shadow.camera.top = d;
        dirLight.shadow.camera.bottom = -d;
        dirLight.shadow.bias = -0.0005;
      }
      scene.add(dirLight);

      // ============================================================
      // 4. Build Park & 3D Jungle Gym
      // ============================================================
      function buildEnvironment() {
        // Grass meadow
        const grassGeo = new THREE.CircleGeometry(46, 48);
        const grassMat = new THREE.MeshLambertMaterial({ color: 0x7bc96f });
        const grass = new THREE.Mesh(grassGeo, grassMat);
        grass.rotation.x = -Math.PI / 2;
        grass.position.y = -0.04;
        grass.receiveShadow = true;
        scene.add(grass);

        // Sandbox floor under Jungle Gym
        const sandGeo = new THREE.CylinderGeometry(GYM.parkRadius + 0.4, GYM.parkRadius + 0.6, 0.12, 40);
        const sandMat = new THREE.MeshLambertMaterial({ color: 0xf4dca8 });
        const sand = new THREE.Mesh(sandGeo, sandMat);
        sand.position.y = -0.06;
        sand.receiveShadow = true;
        scene.add(sand);

        // Sandbox wooden border ring
        const borderGeo = new THREE.TorusGeometry(GYM.parkRadius + 0.45, 0.18, 10, 48);
        const borderMat = new THREE.MeshLambertMaterial({ color: 0xc88a55 });
        const border = new THREE.Mesh(borderGeo, borderMat);
        border.rotation.x = Math.PI / 2;
        border.position.y = 0.06;
        border.receiveShadow = true;
        scene.add(border);

        // Colorful 3D Jungle Gym (InstancedMesh + MeshLambertMaterial でわずか3ドローコールに超軽量化)
        const gymGroup = new THREE.Group();
        const barRadius = 0.055;
        const jointRadius = 0.078;
        const levelColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xec4899];
        const poleMat = IS_MOBILE
          ? new THREE.MeshLambertMaterial({ color: 0x3b82f6 })
          : new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.32, metalness: 0.25 });
        const jointMat = IS_MOBILE
          ? new THREE.MeshLambertMaterial({ color: 0xf8fafc })
          : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.3 });
        const barMat = IS_MOBILE
          ? new THREE.MeshLambertMaterial({ color: 0xffffff })
          : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.22 });

        const gymSeg = IS_MOBILE ? 6 : 12;
        const poleGeo = new THREE.CylinderGeometry(barRadius, barRadius, GYM.maxY, gymSeg);
        const horizGeo = new THREE.CylinderGeometry(barRadius, barRadius, GYM.halfSpan * 2, gymSeg);
        const jointGeo = new THREE.SphereGeometry(jointRadius, IS_MOBILE ? 6 : 10, IS_MOBILE ? 5 : 8);

        const poleCount = (GYM.cells + 1) * (GYM.cells + 1);
        const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
        const capInst = new THREE.InstancedMesh(jointGeo, jointMat, poleCount);
        const horizCount = GYM.levels * (GYM.cells + 1) * 2;
        const horizInst = new THREE.InstancedMesh(horizGeo, barMat, horizCount);
        if (!IS_MOBILE) {
          poleInst.castShadow = true;
          poleInst.receiveShadow = true;
          horizInst.castShadow = true;
          horizInst.receiveShadow = true;
        }

        const dummy = new THREE.Object3D();
        const tmpColor = new THREE.Color();
        let pIdx = 0;
        for (let ix = 0; ix <= GYM.cells; ix++) {
          for (let iz = 0; iz <= GYM.cells; iz++) {
            const x = -GYM.halfSpan + ix * GYM.step;
            const z = -GYM.halfSpan + iz * GYM.step;
            dummy.position.set(x, GYM.maxY / 2, z);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            poleInst.setMatrixAt(pIdx, dummy.matrix);

            dummy.position.set(x, GYM.maxY, z);
            dummy.updateMatrix();
            capInst.setMatrixAt(pIdx, dummy.matrix);
            pIdx++;
          }
        }
        poleInst.instanceMatrix.needsUpdate = true;
        capInst.instanceMatrix.needsUpdate = true;
        gymGroup.add(poleInst);
        gymGroup.add(capInst);

        let hIdx = 0;
        for (let iy = 1; iy <= GYM.levels; iy++) {
          const y = iy * GYM.step;
          tmpColor.setHex(levelColors[(iy - 1) % levelColors.length]);

          for (let iz = 0; iz <= GYM.cells; iz++) {
            const z = -GYM.halfSpan + iz * GYM.step;
            dummy.position.set(0, y, z);
            dummy.rotation.set(0, 0, Math.PI / 2);
            dummy.updateMatrix();
            horizInst.setMatrixAt(hIdx, dummy.matrix);
            horizInst.setColorAt(hIdx, tmpColor);
            hIdx++;
          }

          for (let ix = 0; ix <= GYM.cells; ix++) {
            const x = -GYM.halfSpan + ix * GYM.step;
            dummy.position.set(x, y, 0);
            dummy.rotation.set(Math.PI / 2, 0, 0);
            dummy.updateMatrix();
            horizInst.setMatrixAt(hIdx, dummy.matrix);
            horizInst.setColorAt(hIdx, tmpColor);
            hIdx++;
          }
        }
        horizInst.instanceMatrix.needsUpdate = true;
        if (horizInst.instanceColor) horizInst.instanceColor.needsUpdate = true;
        gymGroup.add(horizInst);
        scene.add(gymGroup);

        // Decorative Park Trees (スマホでは本数・ポリゴン削減、PCではフル表示)
        const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8d5524 });
        const leafMat1 = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
        const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x43a047 });
        const treeCoords = IS_MOBILE
          ? [[-13, -12], [12, -13], [-11, 13], [13, 12]]
          : [[-13, -12], [-15, 2], [-11, 13], [12, -13], [15, -1], [13, 12], [0, -16], [2, 16], [-7, -15], [8, 15]];
        const segW = IS_MOBILE ? 7 : 12;
        const segH = IS_MOBILE ? 6 : 10;
        treeCoords.forEach(([tx, tz], idx) => {
          const tree = new THREE.Group();
          const h = 2.2 + (idx % 3) * 0.5;
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, h, IS_MOBILE ? 6 : 10), trunkMat);
          trunk.position.y = h / 2;
          trunk.castShadow = !IS_MOBILE;
          tree.add(trunk);

          const crown = new THREE.Mesh(new THREE.SphereGeometry(1.6 + (idx % 2) * 0.4, segW, segH), idx % 2 === 0 ? leafMat1 : leafMat2);
          crown.position.y = h + 1.1;
          crown.castShadow = !IS_MOBILE;
          tree.add(crown);

          tree.position.set(tx, 0, tz);
          scene.add(tree);
        });

        // Park Bench
        const bench = new THREE.Group();
        const woodMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
        const legMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.65), woodMat);
        seat.position.y = 0.52;
        seat.castShadow = true;
        bench.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.1), woodMat);
        back.position.set(0, 0.86, -0.28);
        back.castShadow = true;
        bench.add(back);
        [-0.95, 0.95].forEach(lx => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.55), legMat);
          leg.position.set(lx, 0.26, 0);
          bench.add(leg);
        });
        bench.position.set(0, 0, 11.4);
        bench.rotation.y = Math.PI;
        scene.add(bench);

        // Fluffy Clouds (スマホでは簡略化)
        const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
        const cloudCount = IS_MOBILE ? 3 : 8;
        for (let i = 0; i < cloudCount; i++) {
          const cloud = new THREE.Group();
          const angle = (i / 8) * Math.PI * 2;
          const dist = 22 + (i % 3) * 6;
          for (let b = 0; b < 3; b++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(1.5 + (b === 1 ? 0.6 : 0), 10, 8), cloudMat);
            puff.position.set((b - 1) * 1.4, b === 1 ? 0.4 : 0, 0);
            cloud.add(puff);
          }
          cloud.position.set(Math.cos(angle) * dist, 14 + (i % 3) * 2.5, Math.sin(angle) * dist);
          cloud.lookAt(0, 14, 0);
          scene.add(cloud);
        }
      }

      buildEnvironment();

      // ============================================================
      // 5. Procedural 3D Child Character Builder
      // ============================================================
      function createChildCharacter(config) {
        const root = new THREE.Group();

        const skinMat = new THREE.MeshLambertMaterial({ color: 0xffd5b8 });
        const shirtMat = new THREE.MeshLambertMaterial({ color: config.shirtColor });
        const shortsMat = new THREE.MeshLambertMaterial({ color: config.shortsColor });
        const capMat = new THREE.MeshLambertMaterial({ color: config.capColor });
        const shoeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

        // Body group (moves slightly for bounce)
        const bodyGroup = new THREE.Group();
        root.add(bodyGroup);

        const charSeg = IS_MOBILE ? 7 : 12;
        // Torso
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.46, charSeg), shirtMat);
        torso.position.y = 0.62;
        torso.castShadow = true;
        bodyGroup.add(torso);

        // Shorts
        const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.2, charSeg), shortsMat);
        pelvis.position.y = 0.34;
        pelvis.castShadow = true;
        bodyGroup.add(pelvis);

        // Head
        const headGroup = new THREE.Group();
        headGroup.position.y = 1.06;
        bodyGroup.add(headGroup);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, IS_MOBILE ? 9 : 14, IS_MOBILE ? 7 : 12), skinMat);
        head.castShadow = true;
        headGroup.add(head);

        // Eyes (facing +Z local)
        [-0.09, 0.09].forEach(ex => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
          eye.position.set(ex, 0.02, 0.23);
          headGroup.add(eye);
        });

        // Cap
        const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.275, IS_MOBILE ? 9 : 14, IS_MOBILE ? 6 : 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
        capDome.position.y = 0.04;
        headGroup.add(capDome);

        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), capMat);
        brim.position.set(0, 0.06, 0.22);
        headGroup.add(brim);

        // Oni Horns & Glowing Ring (toggled when isOni)
        const oniDecor = new THREE.Group();
        const hornMat = new THREE.MeshLambertMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
        const hornGeo = new THREE.ConeGeometry(0.065, 0.24, 8);
        [-0.12, 0.12].forEach(hx => {
          const horn = new THREE.Mesh(hornGeo, hornMat);
          horn.position.set(hx, 0.32, 0.04);
          horn.rotation.z = hx < 0 ? 0.25 : -0.25;
          oniDecor.add(horn);
        });
        const oniBeacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshBasicMaterial({ color: 0xff2a2a })
        );
        oniBeacon.position.y = 0.62;
        oniDecor.add(oniBeacon);
        oniDecor.visible = false;
        headGroup.add(oniDecor);

        // Player Marker (small blue diamond when runner)
        let playerMarker = null;
        if (config.isPlayer) {
          playerMarker = new THREE.Mesh(
            new THREE.ConeGeometry(0.12, 0.22, 4),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
          );
          playerMarker.rotation.x = Math.PI;
          playerMarker.position.y = 0.56;
          headGroup.add(playerMarker);
        }

        // Left Arm
        const leftArmPivot = new THREE.Group();
        leftArmPivot.position.set(-0.29, 0.78, 0);
        bodyGroup.add(leftArmPivot);
        const leftArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.42, 8), skinMat);
        leftArmMesh.position.y = -0.18;
        leftArmMesh.castShadow = true;
        leftArmPivot.add(leftArmMesh);
        const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skinMat);
        leftHand.position.y = -0.4;
        leftArmPivot.add(leftHand);

        // Right Arm (Extends forward when tagging!)
        const rightArmPivot = new THREE.Group();
        rightArmPivot.position.set(0.29, 0.78, 0);
        bodyGroup.add(rightArmPivot);
        const rightArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.42, 8), skinMat);
        rightArmMesh.position.y = -0.18;
        rightArmMesh.castShadow = true;
        rightArmPivot.add(rightArmMesh);
        const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
        rightHand.position.y = -0.4;
        rightArmPivot.add(rightHand);

        // Reach glow aura on right hand when stretching
        const reachGlow = new THREE.Mesh(
          new THREE.SphereGeometry(0.19, 12, 10),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.65 })
        );
        reachGlow.position.y = -0.42;
        reachGlow.visible = false;
        rightArmPivot.add(reachGlow);

        // Legs
        const leftLegPivot = new THREE.Group();
        leftLegPivot.position.set(-0.11, 0.28, 0);
        bodyGroup.add(leftLegPivot);
        const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.34, 8), skinMat);
        leftLeg.position.y = -0.15;
        leftLegPivot.add(leftLeg);
        const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.22), shoeMat);
        leftShoe.position.set(0, -0.32, 0.04);
        leftLegPivot.add(leftShoe);

        const rightLegPivot = new THREE.Group();
        rightLegPivot.position.set(0.11, 0.28, 0);
        bodyGroup.add(rightLegPivot);
        const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.34, 8), skinMat);
        rightLeg.position.y = -0.15;
        rightLegPivot.add(rightLeg);
        const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.22), shoeMat);
        rightShoe.position.set(0, -0.32, 0.04);
        rightLegPivot.add(rightShoe);

        // Ground shadow/height ring (always placed at Y=0.04 under character)
        const shadowRing = new THREE.Mesh(
          new THREE.RingGeometry(0.24, 0.38, 20),
          new THREE.MeshBasicMaterial({
            color: config.isPlayer ? 0x38bdf8 : 0x0f172a,
            transparent: true,
            opacity: config.isPlayer ? 0.55 : 0.28,
            side: THREE.DoubleSide
          })
        );
        shadowRing.rotation.x = -Math.PI / 2;
        shadowRing.position.y = 0.04;
        scene.add(shadowRing);

        // Oni ground aura ring
        const oniAura = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.62, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
        );
        oniAura.rotation.x = -Math.PI / 2;
        oniAura.position.y = 0.06;
        oniAura.visible = false;
        scene.add(oniAura);

        scene.add(root);

        return {
          id: config.id,
          name: config.name,
          isPlayer: !!config.isPlayer,
          isOni: false,
          isCrawling: false,
          immuneTimer: 0,
          noTagBackTarget: null,
          mats: {
            skin: skinMat,
            shirt: shirtMat,
            shorts: shortsMat,
            cap: capMat,
            shoe: shoeMat,
            eye: eyeMat
          },
          origColors: {
            skin: 0xffd5b8,
            shirt: config.shirtColor,
            shorts: config.shortsColor,
            cap: config.capColor,
            shoe: 0xffffff,
            eye: 0x1e293b
          },
          mesh: root,
          bodyGroup,
          headGroup,
          oniDecor,
          oniBeacon,
          playerMarker,
          leftArmPivot,
          rightArmPivot,
          rightArmMesh,
          rightHand,
          reachGlow,
          leftLegPivot,
          rightLegPivot,
          shadowRing,
          oniAura,
          pos: new THREE.Vector3(0, 0, 0),
          vel: new THREE.Vector3(0, 0, 0),
          yaw: 0,
          animTime: Math.random() * 10,
          reachTimer: 0,     // >0 while arm is extending
          reachCooldown: 0,  // cooldown between reaches
          reachDir: new THREE.Vector3(0, 0, 1),
          reachTarget: null,
          baseHexColor: '#' + config.shirtColor.toString(16).padStart(6, '0'),
          speechText: '',
          speechShowTimer: 0,
          speechWaitTimer: 1.5 + Math.random() * 4.5,
          aiTarget: new THREE.Vector3(),
          aiRetargetTimer: 0
        };
      }

      // ============================================================
      // 6. Create the player and the usual four opponents
      // ============================================================
      const kids = [
        createChildCharacter({ id: 'player', name: 'あなた', isPlayer: true,  shirtColor: 0x2563eb, shortsColor: 0x1e293b, capColor: 0x38bdf8 }),
        createChildCharacter({ id: 'ai1',    name: 'たろう', isPlayer: false, shirtColor: 0xf59e0b, shortsColor: 0x334155, capColor: 0xfacc15 }),
        createChildCharacter({ id: 'ai2',    name: 'はなこ', isPlayer: false, shirtColor: 0xec4899, shortsColor: 0x6366f1, capColor: 0xf472b6 }),
        createChildCharacter({ id: 'ai3',    name: 'けんた', isPlayer: false, shirtColor: 0x10b981, shortsColor: 0x475569, capColor: 0xfb923c }),
        createChildCharacter({ id: 'ai4',    name: 'みさき', isPlayer: false, shirtColor: 0x8b5cf6, shortsColor: 0x334155, capColor: 0xa78bfa })
      ];
      const player = kids[0];
      const romanizedNames = { ai1: 'Taro', ai2: 'Hanako', ai3: 'Kenta', ai4: 'Misaki', ai5: 'Yuta' };
      let extraOpponent;

      function displayName(kid) {
        if (kid.isPlayer) return state.playerName || t('self');
        return language.current === 'ja' ? kid.name : romanizedNames[kid.id];
      }

      function isOniHard() {
        return state.difficulty === 'oni_hard';
      }

      // Reach particles pool
      const burstParticles = [];
      function spawnTagBurst(pos, colorHex) {
        for (let i = 0; i < 16; i++) {
          const p = new THREE.Mesh(
            new THREE.SphereGeometry(0.09, 6, 6),
            new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
          );
          p.position.copy(pos).add(new THREE.Vector3(0, 0.7, 0));
          const v = new THREE.Vector3(
            (Math.random() - 0.5) * 5,
            Math.random() * 4 + 1.5,
            (Math.random() - 0.5) * 5
          );
          scene.add(p);
          burstParticles.push({ mesh: p, vel: v, life: 0.65 });
        }
      }

      // ============================================================
      // 7. Role Management & UI Sync
      // ============================================================
      const hudEl = document.getElementById('hud');
      let cachedHudBottom = 86;
      function refreshHudMetrics() {
        const bottom = Math.ceil(hudEl.getBoundingClientRect().bottom);
        if (bottom > 20 && bottom !== cachedHudBottom) {
          cachedHudBottom = bottom;
        }
      }
      const roleBadge = document.getElementById('role-badge');
      const timerVal = document.getElementById('timer-val');
      const oniCountPill = document.getElementById('oni-count-pill');
      const oniCountVal = document.getElementById('oni-count-val');
      const fallCountPill = document.getElementById('fall-count-pill');
      const fallCountVal = document.getElementById('fall-count-val');
      const scoreVal = document.getElementById('score-val');
      const scorePill = document.getElementById('score-pill');
      const immuneChip = document.getElementById('immune-chip');
      const outsideChip = document.getElementById('outside-chip');

      const speechBubblesContainer = document.getElementById('speech-bubbles');
      const speechBubbleEls = {};
      const edgeArrowsContainer = document.getElementById('edge-arrows');
      const edgeArrowEls = {};

      function addKidOverlayElements(k) {
        const el = document.createElement('div');
        el.className = 'speech-bubble';
        el.style.borderColor = k.baseHexColor;
        speechBubblesContainer.appendChild(el);
        speechBubbleEls[k.id] = el;
        if (k.isPlayer) return;

        const arrow = document.createElement('div');
        arrow.className = 'edge-arrow';
        arrow.innerHTML = '<div class="edge-arrow-tri"></div><div class="edge-arrow-tag"></div>';
        edgeArrowsContainer.appendChild(arrow);
        edgeArrowEls[k.id] = {
          root: arrow,
          tri: arrow.querySelector('.edge-arrow-tri'),
          tag: arrow.querySelector('.edge-arrow-tag')
        };
      }
      kids.forEach(addKidOverlayElements);
      const touchBtn = document.getElementById('touch-btn');
      const bannerEl = document.getElementById('banner');
      const flashEl = document.getElementById('screen-flash');

      function showBanner(text, isOniStyle) {
        bannerEl.textContent = text;
        bannerEl.className = isOniStyle ? 'oni-banner show' : 'runner-banner show';
        state.bannerTimer = 1.9;
      }

      function triggerFlash(colorRgba) {
        flashEl.style.background = colorRgba;
        flashEl.style.opacity = '1';
        setTimeout(() => { flashEl.style.opacity = '0'; }, 120);
      }

      function updateKidAppearance(k) {
        if (k.immuneTimer > 0) {
          // 5秒間グレー一色
          const gray = 0x9ca3af;
          k.mats.skin.color.setHex(gray);
          k.mats.shirt.color.setHex(gray);
          k.mats.shorts.color.setHex(gray);
          k.mats.cap.color.setHex(gray);
          k.mats.shoe.color.setHex(gray);
          k.mats.eye.color.setHex(0x6b7280);
          k.oniDecor.visible = false;
          k.oniAura.visible = false;
          k.shadowRing.material.color.setHex(0x9ca3af);
        } else if (k.isOni) {
          // 鬼はツノの生えた赤い帽子と赤い服
          k.mats.skin.color.setHex(k.origColors.skin);
          k.mats.shirt.color.setHex(0xdc2626);
          k.mats.shorts.color.setHex(k.origColors.shorts);
          k.mats.cap.color.setHex(0xdc2626);
          k.mats.shoe.color.setHex(k.origColors.shoe);
          k.mats.eye.color.setHex(k.origColors.eye);
          k.oniDecor.visible = true;
          k.oniAura.visible = true;
          k.shadowRing.material.color.setHex(0xef4444);
        } else {
          // 通常の逃げる側
          k.mats.skin.color.setHex(k.origColors.skin);
          k.mats.shirt.color.setHex(k.origColors.shirt);
          k.mats.shorts.color.setHex(k.origColors.shorts);
          k.mats.cap.color.setHex(k.origColors.cap);
          k.mats.shoe.color.setHex(k.origColors.shoe);
          k.mats.eye.color.setHex(k.origColors.eye);
          k.oniDecor.visible = false;
          k.oniAura.visible = false;
          k.shadowRing.material.color.setHex(k.isPlayer ? 0x38bdf8 : 0x0f172a);
        }
        if (k.playerMarker) k.playerMarker.visible = !k.isOni;
      }

      function setOni(newOniKid, announce = true, taggerKid = null) {
        const cfg = getDiffCfg();
        kids.forEach(k => {
          k.isOni = (k === newOniKid);
          // 鬼が連続して変わった場合、以前のグレーアウトを即時解除し、今回タッチした側のみ5秒間グレー＆無敵
          k.immuneTimer = (taggerKid && k === taggerKid) ? 5.0 : 0;
          k.noTagBackTarget = (k === newOniKid && cfg.noTagBack && taggerKid) ? taggerKid : null;
          if (k.isOni) {
            k.reachTimer = 0;
            k.reachTarget = null;
            k.speechShowTimer = 0;
            k.speechWaitTimer = pickSpeechInterval();
          }
          updateKidAppearance(k);
        });

        // Update HUD & Touch Button visibility
        if (player.isOni) {
          roleBadge.textContent = `👹 ${t('youOni')}`;
          roleBadge.className = 'hud-pill oni';
          touchBtn.classList.add('visible');
          if (announce) {
            const msg = (cfg.noTagBack && player.noTagBackTarget)
              ? t('nowOniBlocked', { name: displayName(player.noTagBackTarget) })
              : t('nowOni');
            showBanner(`👹 ${msg}`, true);
            triggerFlash('rgba(239, 68, 68, 0.38)');
            AudioSys.playCaught();
          }
        } else {
          roleBadge.textContent = `🏃 ${t('runner')}`;
          roleBadge.className = 'hud-pill runner';
          touchBtn.classList.remove('visible', 'cooldown', 'pressed');
          if (announce) {
            showBanner(`🏃 ${t('freeAgain')}`, false);
            triggerFlash('rgba(16, 185, 129, 0.32)');
            AudioSys.playTagSuccess();
          }
        }
      }

      // ============================================================
      // 8. Reach / Touch Action (Hands Stretching)
      // ============================================================
      function isTagBlocked(oniKid, target) {
        return target.immuneTimer > 0 || oniKid.noTagBackTarget === target;
      }

      function tagCenterHeight(kid) {
        return kid.isCrawling ? 0.45 : 0.75;
      }

      function sameTagHeight(oniKid, target) {
        return Math.abs(oniKid.pos.y - target.pos.y) <= MAX_TAG_HEIGHT_GAP;
      }

      function reachProgress(kid) {
        // Keep full extension for a few frames so the range is consistent at lower frame rates.
        return Math.min(1, Math.sin(Math.PI * (1 - kid.reachTimer / REACH_DURATION)) / 0.96);
      }

      function oniHardReachDistance(progress) {
        return ONI_HARD_REST_REACH + progress * (ONI_HARD_TAG_RANGE - ONI_HARD_REST_REACH);
      }

      function findOniHardTagTarget(blockedOnly = false) {
        const shoulderY = player.pos.y + tagCenterHeight(player);
        let nearest = null;
        let minDistance = ONI_HARD_TAG_RANGE;

        for (const other of kids) {
          if (other === player || other.isOni || isTagBlocked(player, other) !== blockedOnly || !sameTagHeight(player, other)) continue;
          const dx = other.pos.x - player.pos.x;
          const dy = other.pos.y + tagCenterHeight(other) - shoulderY;
          const dz = other.pos.z - player.pos.z;
          // Reach toward nearby targets even when the player's last movement faced another way.
          const distance = Math.hypot(dx, dy, dz);
          if (distance > minDistance) continue;
          nearest = { kid: other, dx, dy, dz, distance };
          minDistance = distance;
        }
        return nearest;
      }

      function findNearestValidTarget(oniKid, maxDist = 4.0) {
        let nearest = null;
        let minDistance = maxDist;

        for (const other of kids) {
          if (other === oniKid || isTagBlocked(oniKid, other) || !sameTagHeight(oniKid, other)) continue;
          const distance = oniKid.pos.distanceTo(other.pos);
          if (distance < minDistance) {
            minDistance = distance;
            nearest = other;
          }
        }
        return nearest;
      }

      function triggerReach(kid) {
        if (kid.reachCooldown > 0 || !kid.isOni || state.phase !== 'playing') return;
        const cfg = getDiffCfg();
        kid.reachTimer = REACH_DURATION;
        kid.reachCooldown = 0.55;
        kid.reachYaw = kid.yaw;

        const assistedReach = kid.isPlayer && isOniHard();
        const target = assistedReach ? null : findNearestValidTarget(kid, 5.0);
        kid.reachTarget = target;
        const oniShoulderY = kid.isCrawling ? 0.45 : 0.78;
        if (target) {
          const targetCenterY = target.isCrawling ? 0.45 : 0.75;
          const dir = new THREE.Vector3(
            target.pos.x - kid.pos.x,
            (target.pos.y + targetCenterY) - (kid.pos.y + oniShoulderY),
            target.pos.z - kid.pos.z
          );
          if (dir.lengthSq() > 0.0001) {
            dir.normalize();
            kid.reachDir.copy(dir);
            kid.yaw = Math.atan2(dir.x, dir.z);
          } else {
            kid.reachDir.set(Math.sin(kid.yaw), 0, Math.cos(kid.yaw));
          }
        } else {
          kid.reachDir.set(Math.sin(kid.yaw), 0, Math.cos(kid.yaw));
        }

        if (kid.isPlayer) {
          AudioSys.playReach();
          touchBtn.classList.add('pressed');
          setTimeout(() => touchBtn.classList.remove('pressed'), 140);
          // 押した瞬間にも即時判定を実行
          const hit = checkTagHit(kid);
          if (!hit && assistedReach && !kid.reachTarget) {
            const blocked = findOniHardTagTarget(true)?.kid;
            if (blocked) {
              const name = displayName(blocked);
              showBanner(kid.noTagBackTarget === blocked ? `🚫 ${t('back', { name })}` : `🛡️ ${t('immune', { name })}`, true);
              AudioSys.playBlocked();
            }
          } else if (!hit && !assistedReach) {
            // 近くに「タッチ返し禁止」または「無敵」の子がいた場合は分かりやすく通知
            for (const other of kids) {
              if (other === kid || !sameTagHeight(kid, other)) continue;
              if (kid.pos.distanceTo(other.pos) < 2.6) {
                if (cfg.noTagBack && kid.noTagBackTarget === other) {
                  showBanner(`🚫 ${t('back', { name: displayName(other) })}`, true);
                  AudioSys.playBlocked();
                  break;
                } else if (other.immuneTimer > 0) {
                  showBanner(`🛡️ ${t('immune', { name: displayName(other) })}`, true);
                  AudioSys.playBlocked();
                  break;
                }
              }
            }
          }
        }
      }

      function checkTagHit(oniKid) {
        if (!oniKid.isOni || state.phase !== 'playing') return false;
        if (oniKid.isPlayer && isOniHard()) {
          const target = findOniHardTagTarget();
          oniKid.reachTarget = target?.kid || null;
          if (target && target.distance > 0.0001) {
            oniKid.reachDir.set(target.dx, target.dy, target.dz).divideScalar(target.distance);
          } else {
            oniKid.reachDir.set(Math.sin(oniKid.reachYaw), 0, Math.cos(oniKid.reachYaw));
          }
          const progress = reachProgress(oniKid);
          if (!target || state.tagLockTimer > 0 || target.distance > oniHardReachDistance(progress)) return false;
          applyTag(oniKid, target.kid);
          return true;
        }
        if (state.tagLockTimer > 0) return false;
        const cfg = getDiffCfg();
        const oniShoulderY = oniKid.isCrawling ? 0.45 : 0.78;
        // 伸ばしている間もターゲットが動けばその3D中心方向へ手を向けつつ、射程距離(1.25)は維持
        if (oniKid.reachTarget && !isTagBlocked(oniKid, oniKid.reachTarget) && sameTagHeight(oniKid, oniKid.reachTarget)) {
          const ty = oniKid.reachTarget.isCrawling ? 0.45 : 0.75;
          const liveDir = new THREE.Vector3(
            oniKid.reachTarget.pos.x - oniKid.pos.x,
            (oniKid.reachTarget.pos.y + ty) - (oniKid.pos.y + oniShoulderY),
            oniKid.reachTarget.pos.z - oniKid.pos.z
          );
          if (liveDir.lengthSq() > 0.0001) {
            oniKid.reachDir.copy(liveDir.normalize());
          }
        }
        const handPos = oniKid.pos.clone()
          .add(new THREE.Vector3(0, oniShoulderY, 0))
          .add(oniKid.reachDir.clone().multiplyScalar(1.25));

        let hit = null;
        let closestHandDistance = Infinity;
        for (const other of kids) {
          if (other === oniKid || isTagBlocked(oniKid, other) || !sameTagHeight(oniKid, other)) continue;
          const targetCenterY = other.isCrawling ? 0.45 : 0.75;
          const targetCenter = other.pos.clone().add(new THREE.Vector3(0, targetCenterY, 0));
          const distToHand = handPos.distanceTo(targetCenter);
          const distBody = oniKid.pos.distanceTo(other.pos);
          if ((distToHand < 1.15 || distBody < cfg.tagRange * 0.78) && distToHand < closestHandDistance) {
            hit = other;
            closestHandDistance = distToHand;
          }
        }
        if (!hit) return false;
        applyTag(oniKid, hit);
        return true;
      }

      function applyTag(oniKid, other) {
        const cfg = getDiffCfg();
        state.tagLockTimer = 0.35;
        state.hudTimer = 0;
        spawnTagBurst(other.pos, oniKid.isPlayer ? 0xfacc15 : 0xef4444);

        if (oniKid.isPlayer) {
          state.tagsLanded++;
          state.score += SCORE.tag;
        } else if (other.isPlayer && cfg.maxOniCount) {
          state.timesCaught++;
        } else if (!other.isPlayer) {
          showBanner(`⚡ ${t('becameOni', { name: displayName(other) })}`, true);
        }

        setOni(other, oniKid.isPlayer || other.isPlayer, oniKid);
        if (other.isPlayer && cfg.maxOniCount && state.timesCaught >= cfg.maxOniCount) {
          updateHUD();
          finishGame('caught_max');
          return;
        }

        // Small knockback away from the new oni, keeping the tagger inside the park.
        const push = oniKid.pos.clone().sub(other.pos);
        push.y = 0;
        if (push.lengthSq() > 0.001) {
          push.setLength(1.3);
          oniKid.pos.add(push);
          clampToPark(oniKid.pos);
        }
      }

      // ============================================================
      // 9. Jungle Gym Spatial Helpers
      // ============================================================
      function isInsideGymXZ(x, z, margin = 0.45) {
        const limit = GYM.halfSpan + margin;
        return Math.abs(x) <= limit && Math.abs(z) <= limit;
      }

      function clampToPark(pos) {
        const r = Math.hypot(pos.x, pos.z);
        if (r > GYM.parkRadius) {
          const s = GYM.parkRadius / r;
          pos.x *= s;
          pos.z *= s;
        }
        if (pos.y < 0) pos.y = 0;
        if (pos.y > GYM.maxY) pos.y = GYM.maxY;
      }

      // ============================================================
      // 10. Player & AI Update Logic
      // ============================================================
      function updatePlayer(dt) {
        // 左スティック: タッチ操作 + WASD優先 + マウス位置(画面中心基準)
        let lx = input.leftX;
        let ly = input.leftY;
        let kx = 0, ky = 0;
        if (input.keys['KeyA']) kx -= 1;
        if (input.keys['KeyD']) kx += 1;
        if (input.keys['KeyW']) ky -= 1;
        if (input.keys['KeyS']) ky += 1;
        if (kx !== 0 || ky !== 0) {
          lx += kx;
          ly += ky;
        } else if (input.mouseActive && Math.hypot(lx, ly) < 0.05) {
          lx = input.mouseLeftX;
          ly = input.mouseLeftY;
        }
        const lLen = Math.hypot(lx, ly);
        if (lLen > 1) { lx /= lLen; ly /= lLen; }

        // 右スティック: タッチ操作 + 矢印キー上下左右
        let rx = input.rightX;
        let ry = input.rightY;
        if (input.keys['ArrowLeft']) rx -= 1;
        if (input.keys['ArrowRight']) rx += 1;
        if (input.keys['ArrowUp']) ry -= 1;
        if (input.keys['ArrowDown']) ry += 1;
        rx = Math.max(-1, Math.min(1, rx));
        ry = Math.max(-1, Math.min(1, ry));

        // PC入力時も仮想スティックのノブを視覚的に連動させる
        if (input.mouseActive && Math.hypot(input.leftX, input.leftY) < 0.05) {
          leftKnobEl.style.transform = `translate(${lx * 38}px, ${ly * 38}px)`;
          leftKnobEl.classList.toggle('active', lLen > 0.05);
        }
        if (Math.hypot(input.rightX, input.rightY) < 0.05) {
          rightKnobEl.style.transform = `translate(${rx * 38}px, ${ry * 38}px)`;
          rightKnobEl.classList.toggle('active', Math.hypot(rx, ry) > 0.05);
        }

        // Right stick X rotates camera yaw (設定のカメラ感度を反映)
        state.cameraYaw -= rx * 2.25 * state.cameraSensitivity * dt;

        // Left stick moves horizontally relative to camera yaw (逃げ側は鬼より +1.0 速い・プレイヤー/AI共通)
        const moveSpeed = getDiffCfg().moveSpeed + (player.isOni ? 0 : 1.0);
        const sinY = Math.sin(state.cameraYaw);
        const cosY = Math.cos(state.cameraYaw);
        // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
        const moveX = (-sinY * (-ly) + cosY * lx) * moveSpeed;
        const moveZ = (-cosY * (-ly) - sinY * lx) * moveSpeed;

        player.pos.x += moveX * dt;
        player.pos.z += moveZ * dt;

        // Right stick Y moves vertically (3D climbing) when inside jungle gym
        const inGym = isInsideGymXZ(player.pos.x, player.pos.z, GYM.climbMargin);
        const previousHeight = player.pos.y;
        const climbSpeed = moveSpeed * 0.85;
        let climbingY = 0;

        if (inGym) {
          // ry < 0 is UP on stick -> climb UP (+Y)
          climbingY = -ry * climbSpeed;
          player.pos.y += climbingY * dt;
        } else {
          // Outside jungle gym: gravity pulls smoothly to ground
          if (player.pos.y > 0) {
            player.pos.y = Math.max(0, player.pos.y - 6.8 * dt);
          }
        }

        clampToPark(player.pos);

        const horizSpeed = Math.hypot(moveX, moveZ);
        if (player.reachTimer > 0 && Math.hypot(player.reachDir.x, player.reachDir.z) > 0.05) {
          // 三人称で手を伸ばしている間は相手方向を向き続ける
          player.yaw = Math.atan2(player.reachDir.x, player.reachDir.z);
        } else if (horizSpeed > 0.2) {
          // 三人称：移動方向に向く
          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - player.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          player.yaw += diff * Math.min(1, dt * 12);
        }

        // Climb sound feedback
        if (inGym && Math.abs(climbingY) > 0.6) {
          state.climbSoundTimer -= dt;
          if (state.climbSoundTimer <= 0) {
            AudioSys.playClimb();
            state.climbSoundTimer = 0.28;
          }
        }

        // 自分より上にジャングルジムがある場合は外側以外では、上りと下り以外はハイハイの姿勢
        const inGymCore = isInsideGymXZ(player.pos.x, player.pos.z, 0.35);
        const hasBarsAbove = player.pos.y < GYM.maxY - 0.35;
        const isVertMoving = Math.abs(climbingY) > 0.35;
        player.isCrawling = inGymCore && hasBarsAbove && !isVertMoving;

        if (player.isCrawling !== state.wasCrawling) {
          AudioSys.playCrawlToggle(player.isCrawling);
          state.wasCrawling = player.isCrawling;
        }
        if (!IS_MOBILE && horizSpeed > 0.45 && !isVertMoving) {
          state.stepSoundTimer -= dt;
          if (state.stepSoundTimer <= 0) {
            AudioSys.playFootstep(player.isCrawling);
            state.stepSoundTimer = player.isCrawling ? 0.28 : 0.32;
          }
        }

        // Animate player limbs
        animateCharacter(player, horizSpeed, Math.abs(climbingY), inGym && isVertMoving && player.pos.y > 0.05, player.isCrawling, dt);

        const outsideGround = !inGym && player.pos.y === 0;
        updateOutsideEntry(outsideGround);

        const fallLimit = getDiffCfg().maxOutsideFalls;
        if (outsideGround && previousHeight > 0) {
          state.outsideFalls++;
          state.hudTimer = 0;
          if (fallLimit && state.outsideFalls >= fallLimit) {
            updateHUD();
            finishGame('fall_max');
            return;
          }
        }

        // Reach update
        // A press during the role-swap lock keeps its full reach once tagging resumes.
        if (player.isOni && isOniHard() && player.reachTimer > 0 && state.tagLockTimer > 0) return;

        if (player.reachCooldown > 0) {
          player.reachCooldown = Math.max(0, player.reachCooldown - dt);
        }
        touchBtn.classList.toggle('cooldown', player.reachCooldown > 0.05);

        if (player.reachTimer > 0) {
          player.reachTimer = Math.max(0, player.reachTimer - dt);
          if (player.isOni && (!isOniHard() || player.reachTimer > 0)) checkTagHit(player);
        }
      }

      function pickRandomGymPoint(preferHigh = false) {
        const ix = Math.floor(Math.random() * (GYM.cells + 1));
        const iz = Math.floor(Math.random() * (GYM.cells + 1));
        const iy = preferHigh
          ? Math.floor(Math.random() * GYM.levels) + 1
          : Math.floor(Math.random() * (GYM.levels + 1));
        return new THREE.Vector3(
          -GYM.halfSpan + ix * GYM.step,
          iy * GYM.step,
          -GYM.halfSpan + iz * GYM.step
        );
      }

      function updateAI(kid, dt) {
        const cfg = getDiffCfg();
        const oniKid = kids.find(k => k.isOni);
        kid.aiRetargetTimer -= dt;

        let desiredVel = new THREE.Vector3();

        if (kid.isOni) {
          // Chase nearest non-oni & non-immune kid
          let nearest = null;
          let minD = Infinity;
          for (const other of kids) {
            if (other === kid) continue;
            if (other.immuneTimer > 0) continue; // 5秒間は無敵なので追わない
            if (cfg.noTagBack && kid.noTagBackTarget === other) continue; // 鬼むず: タッチ返し禁止
            const d = kid.pos.distanceTo(other.pos);
            if (d < minD) {
              minD = d;
              nearest = other;
            }
          }
          if (nearest) {
            const toTarget = nearest.pos.clone().sub(kid.pos);
            const dist = toTarget.length();
            if (dist > 0.1) {
              toTarget.normalize();
              desiredVel.copy(toTarget).multiplyScalar(cfg.moveSpeed);
            }
            // If close enough, AI Oni reaches out to tag!
            if (dist < cfg.tagRange + 0.35 && state.tagLockTimer <= 0 && kid.reachCooldown <= 0) {
              triggerReach(kid);
            }
          }
        } else {
          // Runner AI: flee from Oni while weaving around the 3D jungle gym
          if (kid.aiRetargetTimer <= 0 || kid.pos.distanceTo(kid.aiTarget) < 0.7) {
            // Pick a jungle gym point far from Oni
            let bestPt = pickRandomGymPoint(true);
            let bestScore = -Infinity;
            for (let t = 0; t < 6; t++) {
              const cand = pickRandomGymPoint(Math.random() > 0.25);
              const dOni = oniKid ? cand.distanceTo(oniKid.pos) : 5;
              const sc = dOni + Math.random() * 1.6;
              if (sc > bestScore) {
                bestScore = sc;
                bestPt = cand;
              }
            }
            kid.aiTarget.copy(bestPt);
            kid.aiRetargetTimer = 1.6 + Math.random() * 1.4;
          }

          const toGoal = kid.aiTarget.clone().sub(kid.pos);
          if (toGoal.length() > 0.1) toGoal.normalize();

          // Repulsion if Oni is close
          if (oniKid) {
            const away = kid.pos.clone().sub(oniKid.pos);
            const dOni = away.length();
            if (dOni < 4.0 && dOni > 0.05) {
              away.normalize().multiplyScalar((4.0 - dOni) * 0.7);
              toGoal.add(away).normalize();
            }
          }
          desiredVel.copy(toGoal).multiplyScalar(cfg.moveSpeed + 1.0);
        }

        // Prevent going up outside jungle gym
        const inGym = isInsideGymXZ(kid.pos.x, kid.pos.z, GYM.climbMargin);
        if (!inGym && desiredVel.y > 0) {
          // Steer back toward jungle gym center
          desiredVel.x += -kid.pos.x * 0.6;
          desiredVel.z += -kid.pos.z * 0.6;
          desiredVel.y = -4.0;
        } else if (!inGym && kid.pos.y > 0) {
          desiredVel.y = -5.5;
        }

        kid.pos.addScaledVector(desiredVel, dt);
        clampToPark(kid.pos);

        const hSpeed = Math.hypot(desiredVel.x, desiredVel.z);
        if (hSpeed > 0.15) {
          const targetYaw = Math.atan2(desiredVel.x, desiredVel.z);
          let diff = targetYaw - kid.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          kid.yaw += diff * Math.min(1, dt * 9);
        }

        const inGymCore = isInsideGymXZ(kid.pos.x, kid.pos.z, 0.35);
        const hasBarsAbove = kid.pos.y < GYM.maxY - 0.35;
        const isVertMoving = Math.abs(desiredVel.y) > 0.35;
        kid.isCrawling = inGymCore && hasBarsAbove && !isVertMoving;
        animateCharacter(kid, hSpeed, Math.abs(desiredVel.y), inGym && isVertMoving && kid.pos.y > 0.05, kid.isCrawling, dt);

        if (kid.reachCooldown > 0) kid.reachCooldown = Math.max(0, kid.reachCooldown - dt);
        if (kid.reachTimer > 0) {
          kid.reachTimer = Math.max(0, kid.reachTimer - dt);
          if (kid.isOni) checkTagHit(kid);
        }
      }

      const armDown = new THREE.Vector3(0, -1, 0);

      function animateCharacter(kid, horizSpeed, vertSpeed, isClimbing, isCrawling, dt) {
        kid.mesh.position.copy(kid.pos);
        kid.mesh.rotation.y = kid.yaw;

        // Ground shadow ring stays on ground directly below character
        kid.shadowRing.position.set(kid.pos.x, 0.04, kid.pos.z);
        const heightScale = Math.max(0.55, 1 - kid.pos.y * 0.06);
        kid.shadowRing.scale.setScalar(heightScale);

        if (kid.isOni) {
          kid.oniAura.position.set(kid.pos.x, kid.pos.y + 0.06, kid.pos.z);
          kid.oniBeacon.rotation.y += dt * 4;
        }

        const speed = Math.hypot(horizSpeed, vertSpeed);
        if (speed > 0.15) {
          kid.animTime += dt * (4.5 + speed * 1.8);
        }

        const swing = speed > 0.15 ? Math.sin(kid.animTime) * 0.65 : 0;
        if (kid.isPlayer) kid.rightArmPivot.rotation.set(0, 0, 0);

        if (isCrawling) {
          // ハイハイ（四つん這いで潜る姿勢）
          kid.bodyGroup.rotation.x += (Math.PI * 0.44 - kid.bodyGroup.rotation.x) * Math.min(1, dt * 12);
          kid.bodyGroup.position.y = 0.28 + (speed > 0.15 ? Math.abs(Math.sin(kid.animTime)) * 0.03 : 0);
          kid.headGroup.rotation.x = -0.65; // 前を見るために顔を上げる
          kid.leftLegPivot.rotation.x = 0.45 + swing * 0.7;
          kid.rightLegPivot.rotation.x = 0.45 - swing * 0.7;
          kid.leftArmPivot.rotation.x = -1.35 - swing * 0.65;

          if (kid.reachTimer > 0) {
            const t = Math.sin((kid.reachTimer / REACH_DURATION) * Math.PI);
            kid.rightArmPivot.rotation.x = -Math.PI * 0.9;
            kid.rightArmPivot.scale.set(1, 1 + t * 1.45, 1);
            kid.reachGlow.visible = true;
            kid.reachGlow.scale.setScalar(0.8 + t * 0.6);
          } else {
            kid.rightArmPivot.scale.set(1, 1, 1);
            kid.reachGlow.visible = false;
            kid.rightArmPivot.rotation.x = -1.35 + swing * 0.65;
          }
        } else {
          // 立ち・登り降り姿勢
          kid.bodyGroup.rotation.x += (0 - kid.bodyGroup.rotation.x) * Math.min(1, dt * 12);
          kid.headGroup.rotation.x = 0;

          // Legs
          kid.leftLegPivot.rotation.x = swing;
          kid.rightLegPivot.rotation.x = -swing;

          // Left arm
          if (isClimbing) {
            kid.leftArmPivot.rotation.x = -2.2 + Math.sin(kid.animTime) * 0.45;
          } else {
            kid.leftArmPivot.rotation.x = -swing * 0.85;
          }

          // Right arm: stretches forward when reaching!
          if (kid.reachTimer > 0) {
            const t = Math.sin((kid.reachTimer / REACH_DURATION) * Math.PI); // 0 -> 1 -> 0
            kid.rightArmPivot.rotation.x = -Math.PI / 2; // straight forward (+Z)
            kid.rightArmPivot.scale.set(1, 1 + t * 1.45, 1); // visibly stretches arm!
            kid.reachGlow.visible = true;
            kid.reachGlow.scale.setScalar(0.8 + t * 0.6);
          } else {
            kid.rightArmPivot.scale.set(1, 1, 1);
            kid.reachGlow.visible = false;
            if (isClimbing) {
              kid.rightArmPivot.rotation.x = -2.2 - Math.sin(kid.animTime) * 0.45;
            } else {
              kid.rightArmPivot.rotation.x = swing * 0.85;
            }
          }

          // Subtle bounce
          kid.bodyGroup.position.y = speed > 0.15 ? Math.abs(Math.sin(kid.animTime)) * 0.07 : 0;
        }

        if (kid.isPlayer && isOniHard() && kid.reachTarget && kid.reachTimer > 0) {
          const target = kid.reachTarget;
          _tmpV1.copy(target.pos);
          _tmpV1.y += tagCenterHeight(target);
          kid.bodyGroup.worldToLocal(_tmpV1).sub(kid.rightArmPivot.position);
          const targetDistance = _tmpV1.length();
          const reach = oniHardReachDistance(reachProgress(kid));
          if (targetDistance > 0.0001) {
            const handRestLength = -kid.rightHand.position.y;
            kid.rightArmPivot.quaternion.setFromUnitVectors(armDown, _tmpV1.divideScalar(targetDistance));
            kid.rightArmPivot.scale.y = Math.max(handRestLength, Math.min(reach, targetDistance)) / handRestLength;
          }
        }
      }

      // ============================================================
      // 11. Camera Follow
      // ============================================================
      const camTarget = new THREE.Vector3();
      const camDesired = new THREE.Vector3();

      function updateCamera(dt) {
        // Use the same third-person camera at every difficulty.
        const dist = 6.6;
        const heightOffset = 2.6;
        camDesired.set(
          player.pos.x + Math.sin(state.cameraYaw) * dist,
          Math.max(1.4, player.pos.y + heightOffset),
          player.pos.z + Math.cos(state.cameraYaw) * dist
        );
        camera.position.lerp(camDesired, Math.min(1, dt * 8));
        camTarget.set(player.pos.x, player.pos.y + 0.95, player.pos.z);
        camera.lookAt(camTarget);
      }

      // ============================================================
      // 12. Dual Virtual Joysticks (Multi-Touch + Mouse)
      // ============================================================
      function blockBrowserZoom(event) {
        if (state.phase === 'playing' && event.cancelable) event.preventDefault();
      }

      function handlePlayfieldTouch(event) {
        const onPlayfield = event.target.closest?.('#game-canvas, .stick-zone, #touch-btn');
        // Leave ordinary HUD taps to the browser so pause and sound still receive a click.
        if (onPlayfield || (event.type === 'touchmove' && event.touches.length > 1)) {
          blockBrowserZoom(event);
        }
      }

      // Cancel Safari's native touch and zoom actions separately from the pointer input.
      for (const type of ['touchstart', 'touchmove', 'touchend']) {
        container.addEventListener(type, handlePlayfieldTouch, { passive: false });
      }
      for (const type of ['gesturestart', 'gesturechange']) {
        document.addEventListener(type, blockBrowserZoom, { capture: true, passive: false });
      }

      function bindStick(zoneId, knobId, onChange) {
        const zone = document.getElementById(zoneId);
        const knob = document.getElementById(knobId);
        const maxR = 38;
        let activePointerId = null;

        function updateFromClient(clientX, clientY) {
          const rect = zone.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          let dx = clientX - cx;
          let dy = clientY - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dy = (dy / dist) * maxR;
          }
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
          onChange(dx / maxR, dy / maxR);
        }

        function reset() {
          const pointerId = activePointerId;
          activePointerId = null;
          if (pointerId !== null && zone.hasPointerCapture(pointerId)) zone.releasePointerCapture(pointerId);
          knob.classList.remove('active');
          knob.style.transform = 'translate(0px, 0px)';
          onChange(0, 0);
        }

        zone.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          AudioSys.ensure();
          if (activePointerId !== null || state.phase !== 'playing') return;
          activePointerId = e.pointerId;
          try { zone.setPointerCapture(e.pointerId); } catch (err) {}
          knob.classList.add('active');
          updateFromClient(e.clientX, e.clientY);
        });

        zone.addEventListener('pointermove', (e) => {
          if (e.pointerId !== activePointerId) return;
          e.preventDefault();
          updateFromClient(e.clientX, e.clientY);
        });

        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          zone.addEventListener(type, (e) => {
            if (e.pointerId === activePointerId) reset();
          });
        }

        return reset;
      }

      const leftKnobEl = document.getElementById('left-stick-knob');
      const rightKnobEl = document.getElementById('right-stick-knob');

      const resetLeftStick = bindStick('left-stick-zone', 'left-stick-knob', (x, y) => {
        input.leftX = x;
        input.leftY = y;
      });

      const resetRightStick = bindStick('right-stick-zone', 'right-stick-knob', (x, y) => {
        input.rightX = x;
        input.rightY = y;
      });

      // マウスを左スティックとして扱う（画面中心基準、デッドゾーン付き）
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || state.phase !== 'playing') return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const cx = w / 2;
        const cy = h / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        const deadZone = 30;
        const maxDist = Math.min(w, h) * 0.28;
        if (dist <= deadZone) {
          input.mouseLeftX = 0;
          input.mouseLeftY = 0;
        } else {
          const norm = Math.min(1, (dist - deadZone) / Math.max(40, maxDist - deadZone));
          input.mouseLeftX = (dx / dist) * norm;
          input.mouseLeftY = (dy / dist) * norm;
        }
        input.mouseActive = true;
      });

      window.addEventListener('pointerleave', () => {
        input.mouseActive = false;
        input.mouseLeftX = 0;
        input.mouseLeftY = 0;
      });

      // PC左クリックでタッチ（マウス入力のみに限定し、スマホの合成マウスイベント誤爆を防止）
      window.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || state.phase !== 'playing' || !player.isOni) return;
        if (e.target && e.target.closest && e.target.closest('button, .stick-zone, .overlay')) return;
        AudioSys.ensure();
        triggerReach(player);
      });

      // Touch button handler
      touchBtn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || state.phase !== 'playing' || !player.isOni) return;
        e.preventDefault();
        AudioSys.ensure();
        triggerReach(player);
      });
      touchBtn.addEventListener('click', (e) => {
        if (e.detail !== 0) return;
        AudioSys.ensure();
        triggerReach(player);
      });

      // Keyboard fallback for desktop (矢印キー上下左右=右スティック, Enter=タッチ)
      window.addEventListener('keydown', (e) => {
        if (e.code !== 'Escape' && (state.phase !== 'playing' || e.target.closest?.('input, select, textarea'))) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        input.keys[e.code] = true;
        if (e.code === 'Enter' && player.isOni && !e.repeat && !e.target.closest?.('button, a')) {
          AudioSys.ensure();
          triggerReach(player);
        }
        if (e.code === 'Escape') {
          if (!settingsOverlay.classList.contains('hidden')) {
            document.getElementById('close-settings-btn').click();
          } else if (!howtoOverlay.classList.contains('hidden')) {
            document.getElementById('close-howto-btn').click();
          } else if (state.phase === 'playing' || state.phase === 'paused') {
            document.getElementById('pause-btn').click();
          }
        }
      });
      window.addEventListener('keyup', (e) => {
        input.keys[e.code] = false;
      });

      function clearInputs() {
        resetLeftStick();
        resetRightStick();
        input.mouseLeftX = 0;
        input.mouseLeftY = 0;
        input.mouseActive = false;
        input.keys = {};
      }

      window.addEventListener('blur', clearInputs);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          clearInputs();
          AudioSys.stopBgm();
          if (state.phase === 'playing') {
            state.phase = 'paused';
            updateEdgeArrows();
            updateSpeechBubbles(0);
            pauseOverlay.classList.remove('hidden');
          }
        }
      });

      // ============================================================
      // 13. Match Lifecycle (Start, Pause, Finish)
      // ============================================================
      const pauseOverlay = document.getElementById('pause-overlay');
      const settingsOverlay = document.getElementById('settings-overlay');
      const resultOverlay = document.getElementById('result-overlay');
      const sensSlider = document.getElementById('camera-sens-slider');
      const sensValLabel = document.getElementById('sens-val-label');
      const bgmSlider = document.getElementById('bgm-vol-slider');
      const bgmValLabel = document.getElementById('bgm-val-label');
      const seSlider = document.getElementById('se-vol-slider');
      const seValLabel = document.getElementById('se-val-label');

      function syncSensitivityUI() {
        sensSlider.value = String(state.cameraSensitivity.toFixed(1));
        sensValLabel.textContent = `${state.cameraSensitivity.toFixed(1)}x`;
        bgmSlider.value = String(Math.round(AudioSys.bgmVol * 100));
        bgmValLabel.textContent = `${Math.round(AudioSys.bgmVol * 100)}%`;
        seSlider.value = String(Math.round(AudioSys.seVol * 100));
        seValLabel.textContent = `${Math.round(AudioSys.seVol * 100)}%`;
      }
      syncSensitivityUI();

      sensSlider.addEventListener('input', () => {
        state.cameraSensitivity = parseFloat(sensSlider.value) || 1.0;
        sensValLabel.textContent = `${state.cameraSensitivity.toFixed(1)}x`;
        try { localStorage.setItem('jungle_gym_tag_sens_v1', String(state.cameraSensitivity)); } catch (e) {}
      });

      bgmSlider.addEventListener('input', () => {
        AudioSys.bgmVol = (parseInt(bgmSlider.value, 10) || 0) / 100;
        bgmValLabel.textContent = `${Math.round(AudioSys.bgmVol * 100)}%`;
        try { localStorage.setItem('jungle_gym_tag_bgm_v1', String(AudioSys.bgmVol)); } catch (e) {}
      });

      seSlider.addEventListener('input', () => {
        AudioSys.seVol = (parseInt(seSlider.value, 10) || 0) / 100;
        seValLabel.textContent = `${Math.round(AudioSys.seVol * 100)}%`;
        try { localStorage.setItem('jungle_gym_tag_se_v1', String(AudioSys.seVol)); } catch (e) {}
      });

      function goHome() {
        resetResultShare();
        state.phase = 'title';
        container.classList.add('title-screen');
        AudioSys.stopBgm();
        clearInputs();
        touchBtn.classList.remove('visible', 'cooldown', 'pressed');
        pauseOverlay.classList.add('hidden');
        howtoOverlay.classList.add('hidden');
        settingsOverlay.classList.add('hidden');
        resultOverlay.classList.add('hidden');
        bannerEl.classList.remove('show');
        state.bannerTimer = 0;
        showFromTop(startOverlay);
        updatePlayCount();
        resetPositions();
        setOni(kids[1], false);
        updateEdgeArrows();
        updateSpeechBubbles(0);
      }

      function resetPositions() {
        if (isOniHard()) {
          if (!extraOpponent) {
            extraOpponent = createChildCharacter({ id: 'ai5', name: 'ゆうた', shirtColor: 0x0891b2, shortsColor: 0x334155, capColor: 0x67e8f9 });
            addKidOverlayElements(extraOpponent);
          }
          if (!kids.includes(extraOpponent)) {
            scene.add(extraOpponent.mesh, extraOpponent.shadowRing, extraOpponent.oniAura);
            kids.push(extraOpponent);
          }
          extraOpponent.pos.set(GYM.step, GYM.step, GYM.step);
          extraOpponent.yaw = Math.PI;
        } else if (kids.includes(extraOpponent)) {
          kids.pop();
          scene.remove(extraOpponent.mesh, extraOpponent.shadowRing, extraOpponent.oniAura);
          speechBubbleEls[extraOpponent.id].style.display = 'none';
          edgeArrowEls[extraOpponent.id].root.style.display = 'none';
        }

        // Start the player on the ground next to the gym.
        kids[0].pos.set(0, 0, GYM.halfSpan + 0.42);
        kids[0].yaw = Math.PI;
        kids[1].pos.set(0, GYM.step * 2, -GYM.halfSpan);
        kids[1].yaw = 0;
        kids[2].pos.set(-GYM.halfSpan, GYM.step, 0);
        kids[2].yaw = Math.PI / 2;
        kids[3].pos.set(GYM.halfSpan, GYM.step * 3, 0);
        kids[3].yaw = -Math.PI / 2;
        kids[4].pos.set(-GYM.halfSpan * 0.5, GYM.step * 2, -GYM.halfSpan * 0.5);
        kids[4].yaw = 0.5;

        kids.forEach((k, idx) => {
          k.reachTimer = 0;
          k.reachCooldown = 0;
          k.reachTarget = null;
          k.aiRetargetTimer = 0;
          k.immuneTimer = 0;
          k.noTagBackTarget = null;
          k.speechShowTimer = 0;
          k.speechWaitTimer = 1.5 + idx * 1.8;
          k.speechText = '';
          k.isCrawling = false;
          k.bodyGroup.rotation.x = 0;
          k.bodyGroup.position.y = 0;
          k.headGroup.rotation.x = 0;
          k.mesh.position.copy(k.pos);
          k.mesh.rotation.y = k.yaw;
          k.shadowRing.position.set(k.pos.x, 0.04, k.pos.z);
          k.oniAura.position.set(k.pos.x, k.pos.y + 0.06, k.pos.z);
          updateKidAppearance(k);
        });

        state.cameraYaw = 0;
      }

      function startGame() {
        resetResultShare();
        if (state.phase === 'playing') return;
        AudioSys.ensure();
        AudioSys.playStart();
        AudioSys.startBgm(state.difficulty);
        state.phase = 'playing';
        container.classList.remove('title-screen');
        state.wasCrawling = false;
        state.timeLeft = 120;
        state.elapsedTime = 0;
        state.lastTickSec = 120;
        state.score = SCORE.minimum;
        state.escapeTime = 0;
        state.oniTime = 0;
        state.outsideTime = 0;
        state.outsideCount = 0;
        state.outsideFalls = 0;
        state.wasOutsideGround = false;
        state.tagsLanded = 0;
        state.timesCaught = 0;
        state.tagLockTimer = 1.2;
        state.hudTimer = 0;
        state.stepSoundTimer = 0;
        state.climbSoundTimer = 0;

        resetPositions();
        // Player ALWAYS starts as Runner (逃げる側), AI 1 starts as Oni
        setOni(kids[1], false);
        state.playerName = savePlayerName();
        playerNameInput.blur();
        showBanner(`🏃 ${t('runMessage')}`, false);

        clearInputs();
        startOverlay.classList.add('hidden');
        howtoOverlay.classList.add('hidden');
        settingsOverlay.classList.add('hidden');
        pauseOverlay.classList.add('hidden');
        resultOverlay.classList.add('hidden');
        touchBtn.classList.remove('cooldown', 'pressed');
        updateCamera(1.0);
        updateHUD();
        refreshHudMetrics();
        updateEdgeArrows();
        roundFrameTime = performance.now();
        state.rankingRun = ranking?.start(state.difficulty, state.playerName);
      }

      function finishGame(reason = 'timeout') {
        if (state.phase !== 'playing') return;
        state.phase = 'result';
        clearInputs();
        updateEdgeArrows();
        updateSpeechBubbles(0);
        const cfg = getDiffCfg();
        const won = reason === 'timeout' && !player.isOni;
        if (won) state.score += cfg.clearBonus;
        const finalScore = getDisplayedScore();
        const savedBest = state.bestScores[state.difficulty];
        const best = Math.max(Number.isSafeInteger(savedBest) ? savedBest : 0, finalScore);
        state.bestScores[state.difficulty] = best;
        try { localStorage.setItem(BEST_SCORE_KEY, JSON.stringify(state.bestScores)); } catch (e) {}

        AudioSys.stopBgm();
        AudioSys.playFinish(won);
        touchBtn.classList.remove('visible');

        const resBadge = document.getElementById('result-badge');
        if (reason === 'caught_max') {
          resBadge.textContent = `👹 ${t('limit', { n: cfg.maxOniCount })}`;
          resBadge.className = 'result-badge lose';
        } else if (reason === 'fall_max') {
          resBadge.textContent = `⬇️ ${t('fallLimit', { n: cfg.maxOutsideFalls })}`;
          resBadge.className = 'result-badge lose';
        } else if (won) {
          resBadge.textContent = `🎉 ${t('win', { mode: t(state.difficulty), bonus: cfg.clearBonus })}`;
          resBadge.className = 'result-badge win';
        } else {
          resBadge.textContent = `👹 ${t('timeout')}`;
          resBadge.className = 'result-badge lose';
        }

        const rankTitle = getRankTitle(finalScore);
        document.getElementById('res-rank-title').textContent = rankTitle;
        document.getElementById('res-score').textContent = `${finalScore}pt`;
        document.getElementById('res-best').textContent = `${best}pt`;
        const legacyBest = document.getElementById('res-legacy-best');
        const previousRecords = [];
        if (state.previousBestScore > 0) previousRecords.push(t('oldRecord', { n: state.previousBestScore }));
        if (state.legacyBestScore > 0) previousRecords.push(t('legacy', { n: state.legacyBestScore }));
        legacyBest.hidden = previousRecords.length === 0;
        legacyBest.textContent = previousRecords.join(' / ');
        document.getElementById('res-escape-time').textContent = t('time', { n: Math.round(state.escapeTime) });
        document.getElementById('res-oni-time').textContent = t('time', { n: Math.round(state.oniTime) });
        const tags = t('times', { n: state.tagsLanded });
        document.getElementById('res-tags-label').textContent = cfg.maxOniCount ? `${t('tags')} / ${t('caught')}` : t('tags');
        document.getElementById('res-tags').textContent = cfg.maxOniCount ? `${tags} / ${t('times', { n: state.timesCaught })}` : tags;
        document.getElementById('res-outside').textContent = `${t('time', { n: Math.round(state.outsideTime) })} / ${t('times', { n: state.outsideCount })}`;
        const resultName = document.getElementById('result-player-name');
        resultName.textContent = state.playerName;
        resultName.hidden = !state.playerName;
        document.getElementById('result-ranking-link').href = rankingHref(state.difficulty);

        showFromTop(resultOverlay);
        prepareResultShare();
        state.rankingResult = { run: state.rankingRun, mode: state.difficulty, score: finalScore };
        showResultRanking(state.rankingResult);
      }

      const rankingStatus = document.getElementById('result-ranking-status');
      const rankingRetry = document.getElementById('ranking-retry');
      const rankingList = document.getElementById('result-ranking-list');

      async function showResultRanking(result) {
        const { run, mode, score } = result;
        const stillVisible = () => state.phase === 'result' && state.rankingResult === result;
        rankingRetry.hidden = true;
        rankingList.replaceChildren();
        rankingStatus.textContent = '';
        let message = '';
        let retry = false;

        if (run?.p_display_name) {
          rankingStatus.textContent = t('submitting');
          const saved = await ranking.finish(run, score);
          message = t(saved ? 'submitted' : 'submitFailed');
          retry = !saved;
        }

        try {
          const rows = await ranking.board(mode);
          if (!Array.isArray(rows) || rows.length > 30) throw new Error('Invalid ranking');
          if (!stillVisible()) return;
          for (const row of rows) {
            const li = document.createElement('li');
            for (const value of [row.rank, row.display_name, `${row.score}pt`]) {
              const cell = document.createElement('span');
              cell.textContent = value;
              li.append(cell);
            }
            rankingList.append(li);
          }
          if (!rows.length) message = [message, t('noRecords')].filter(Boolean).join(' · ');
        } catch (error) {
          message = [message, t('boardFailed')].filter(Boolean).join(' · ');
          retry = true;
        }
        if (!stillVisible()) return;
        rankingStatus.textContent = message;
        rankingRetry.hidden = !retry;
      }
      rankingRetry.addEventListener('click', () => showResultRanking(state.rankingResult));

      function updateHUD() {
        const cfg = getDiffCfg();
        timerVal.textContent = t('time', { n: Math.max(0, Math.ceil(state.timeLeft)) });
        oniCountPill.hidden = !cfg.maxOniCount;
        if (cfg.maxOniCount) oniCountVal.textContent = `${state.timesCaught}/${cfg.maxOniCount}`;
        fallCountPill.hidden = !cfg.maxOutsideFalls;
        if (cfg.maxOutsideFalls) fallCountVal.textContent = `${state.outsideFalls}/${cfg.maxOutsideFalls}`;
        scoreVal.textContent = getDisplayedScore();
        scorePill.style.color = player.isOni ? '#dc2626' : '#1e293b';

        if (player.immuneTimer > 0) {
          immuneChip.style.display = 'inline-flex';
          immuneChip.textContent = `🛡️ ${t('immunity', { n: player.immuneTimer.toFixed(1) })}`;
        } else {
          immuneChip.style.display = 'none';
        }

        outsideChip.style.display = state.wasOutsideGround ? 'inline-flex' : 'none';
        if (isOniHard()) refreshHudMetrics();
      }

      const playerNameInput = document.getElementById('player-name');
      try { playerNameInput.value = localStorage.getItem(PLAYER_NAME_KEY) || ''; } catch (error) {}

      function savePlayerName() {
        const name = Array.from(playerNameInput.value.trim().normalize().replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim()).slice(0, 24).join('');
        try {
          if (name) localStorage.setItem(PLAYER_NAME_KEY, name);
          else localStorage.removeItem(PLAYER_NAME_KEY);
        } catch (error) {}
        return name;
      }
      playerNameInput.addEventListener('change', savePlayerName);

      languageSelect.addEventListener('change', () => {
        roleBadge.textContent = `🏃 ${t('runner')}`;
        updateHUD();
      });

      // UI Buttons
      document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          AudioSys.ensure();
          AudioSys.playButton();
          document.querySelectorAll('.diff-btn').forEach(button => {
            button.classList.toggle('selected', button === btn);
            button.setAttribute('aria-pressed', String(button === btn));
          });
          state.difficulty = btn.dataset.diff;
          rankingLink.href = rankingHref(state.difficulty);
        });
      });

      startButton.addEventListener('click', startGame);
      document.getElementById('replay-btn').addEventListener('click', startGame);
      document.getElementById('home-from-result-btn').addEventListener('click', goHome);

      function resumeGame() {
        if (state.phase !== 'paused') return;
        clearInputs();
        roundFrameTime = performance.now();
        state.phase = 'playing';
        AudioSys.startBgm(state.difficulty);
        pauseOverlay.classList.add('hidden');
        updateEdgeArrows();
      }

      document.getElementById('pause-btn').addEventListener('click', () => {
        AudioSys.ensure();
        AudioSys.playButton();
        if (state.phase === 'playing') {
          state.phase = 'paused';
          AudioSys.stopBgm();
          clearInputs();
          updateEdgeArrows();
          updateSpeechBubbles(0);
          pauseOverlay.classList.remove('hidden');
        } else if (state.phase === 'paused') {
          if (!settingsOverlay.classList.contains('hidden')) {
            settingsOverlay.classList.add('hidden');
            pauseOverlay.classList.remove('hidden');
          } else {
            resumeGame();
          }
        }
      });

      document.getElementById('resume-btn').addEventListener('click', () => {
        AudioSys.playButton();
        resumeGame();
      });

      document.getElementById('restart-from-pause-btn').addEventListener('click', startGame);
      document.getElementById('home-from-pause-btn').addEventListener('click', goHome);

      document.getElementById('open-settings-from-start-btn').addEventListener('click', () => {
        state.settingsReturnTo = 'title';
        startOverlay.classList.add('hidden');
        settingsOverlay.classList.remove('hidden');
      });

      document.getElementById('open-settings-from-pause-btn').addEventListener('click', () => {
        state.settingsReturnTo = 'pause';
        pauseOverlay.classList.add('hidden');
        settingsOverlay.classList.remove('hidden');
      });

      document.getElementById('close-settings-btn').addEventListener('click', () => {
        settingsOverlay.classList.add('hidden');
        if (state.settingsReturnTo === 'pause') {
          pauseOverlay.classList.remove('hidden');
        } else {
          showFromTop(startOverlay);
        }
      });

      const fullscreenBtn = document.getElementById('fullscreen-btn');
      if (IS_MOBILE || !document.fullscreenEnabled) {
        fullscreenBtn.style.display = 'none';
      } else {
        fullscreenBtn.addEventListener('click', () => {
          AudioSys.ensure();
          AudioSys.playButton();
          try {
            if (!document.fullscreenElement) {
              container.requestFullscreen().catch(() => {});
            } else {
              document.exitFullscreen().catch(() => {});
            }
          } catch (e) {}
        });
        document.addEventListener('fullscreenchange', () => {
          fullscreenBtn.textContent = document.fullscreenElement ? '🗗' : '⛶';
          setTimeout(handleResize, 60);
        });
      }

      const soundBtn = document.getElementById('sound-btn');
      function updateSoundButton() {
        soundBtn.textContent = AudioSys.muted ? '🔇' : '🔊';
        soundBtn.setAttribute('aria-pressed', String(!AudioSys.muted));
      }
      updateSoundButton();
      soundBtn.addEventListener('click', () => {
        AudioSys.muted = !AudioSys.muted;
        updateSoundButton();
        try { localStorage.setItem(MUTE_KEY, String(AudioSys.muted)); } catch (e) {}
        if (AudioSys.muted) {
          AudioSys.stopBgm();
        } else if (state.phase === 'playing') {
          AudioSys.startBgm(state.difficulty);
        }
      });

      function updateEdgeArrows() {
        if (state.phase !== 'playing') {
          Object.values(edgeArrowEls).forEach(item => { item.root.style.display = 'none'; });
          return;
        }

        const isNormal = (state.difficulty === 'normal');
        const oniHard = isOniHard();

        // ふつう: 自分が逃げている時のみ画面外の鬼を表示
        // 鬼むず: 自分が逃げている時は画面外の鬼のみ表示 / 自分が鬼の時は画面外の子ども全員を色分け表示
        // むずかしい: 矢印なし
        const showOniOnly = (!player.isOni && (isNormal || oniHard));
        const showAllKids = (player.isOni && oniHard);

        if (!showOniOnly && !showAllKids) {
          Object.values(edgeArrowEls).forEach(item => { item.root.style.display = 'none'; });
          return;
        }

        camera.updateMatrixWorld();
        const cfg = getDiffCfg();
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const hudBottom = cachedHudBottom;
        const padX = 48;
        const padTop = Math.min(h * 0.35, hudBottom + 24);
        const padBottom = IS_MOBILE ? (h < 460 ? 124 : 172) : 162;
        const centerX = w / 2;
        const centerY = (padTop + (h - padBottom)) / 2;
        const halfW = Math.max(40, w / 2 - padX);
        const halfH = Math.max(36, (h - padTop - padBottom) / 2);
        const placedArrows = [];

        kids.forEach(k => {
          if (k.isPlayer) return;
          const item = edgeArrowEls[k.id];

          if (showOniOnly && !k.isOni) {
            item.root.style.display = 'none';
            return;
          }

          _tmpV1.set(k.pos.x, k.pos.y + 0.85, k.pos.z);
          _tmpV2.copy(_tmpV1).applyMatrix4(camera.matrixWorldInverse);
          _tmpV3.copy(_tmpV1).project(camera);
          const camLocal = _tmpV2;
          const proj = _tmpV3;

          const isBehind = camLocal.z > 0;
          const onScreen = !isBehind && Math.abs(proj.x) <= 0.92 && Math.abs(proj.y) <= 0.92;

          if (onScreen) {
            item.root.style.display = 'none';
            return;
          }

          let dx = proj.x;
          let dy = -proj.y; // screen Y is down
          if (isBehind) {
            dx = -dx;
            dy = -dy;
          }
          const len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;

          // Clamp to screen edge rectangle
          const tx = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : Infinity;
          const ty = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : Infinity;
          const edgeScale = Math.min(tx, ty);

          let sx = centerX + dx * edgeScale;
          let sy = centerY + dy * edgeScale;
          // 複数の矢印が重ならないようにずらす
          for (let p = 0; p < placedArrows.length; p++) {
            const prev = placedArrows[p];
            if (Math.abs(sx - prev.x) < 76 && Math.abs(sy - prev.y) < 38) {
              if (Math.abs(dx) > Math.abs(dy)) {
                sy += (sy <= centerY ? 42 : -42);
              } else {
                sx += (sx <= centerX ? 82 : -82);
              }
            }
          }
          sx = Math.max(padX, Math.min(w - padX, sx));
          sy = Math.max(padTop, Math.min(h - padBottom, sy));
          placedArrows.push({ x: sx, y: sy });
          const angleDeg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;

          let color = k.baseHexColor;
          const name = displayName(k);
          let label = name;
          if (cfg.noTagBack && player.isOni && player.noTagBackTarget === k) {
            color = '#64748b';
            label = `🚫${name} (${t('blockedMark')})`;
          } else if (k.immuneTimer > 0) {
            color = '#9ca3af';
            label = `${name} (${t('immuneMark')})`;
          } else if (k.isOni) {
            color = '#ef4444';
            label = `👹${name}`;
          }

          if (item.root.style.display !== 'flex') item.root.style.display = 'flex';
          item.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          if (item.lastColor !== color) {
            item.tri.style.borderBottomColor = color;
            item.tag.style.borderColor = color;
            item.lastColor = color;
          }
          item.tri.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
          if (item.lastLabel !== label) {
            item.tag.textContent = label;
            item.lastLabel = label;
          }
        });
      }

      function updateSpeechBubbles(dt) {
        if (state.phase !== 'playing') {
          Object.values(speechBubbleEls).forEach(el => { el.style.display = 'none'; });
          return;
        }

        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const minBubbleY = cachedHudBottom + 34;
        const maxBubbleY = h - (IS_MOBILE ? 156 : 148);
        const maxActive = IS_MOBILE ? 1 : Infinity;
        let activeCount = kids.reduce((acc, item) => acc + (item.speechShowTimer > 0 ? 1 : 0), 0);
        const placedBubbles = [];

        kids.forEach(k => {
          const el = speechBubbleEls[k.id];
          // 鬼は喋らない
          if (k.isOni) {
            k.speechShowTimer = 0;
            el.style.display = 'none';
            return;
          }

          if (k.speechShowTimer > 0) {
            k.speechShowTimer = Math.max(0, k.speechShowTimer - dt);
            if (k.speechShowTimer === 0) {
              k.speechWaitTimer = pickSpeechInterval(); // 2秒・3秒・4秒のいずれかをランダム選択
              el.style.display = 'none';
              return;
            }
          } else {
            k.speechWaitTimer -= dt;
            if (k.speechWaitTimer <= 0 && activeCount < maxActive) {
              k.speechText = pickRunnerPhrase(k.speechText);
              k.speechShowTimer = 2.0; // 2秒表示
              activeCount++;
              el.textContent = k.speechText;
              AudioSys.playSpeechPop();
            } else if (k.speechWaitTimer <= 0) {
              k.speechWaitTimer = 2.0; // 上限に達していたら2秒後に再抽選
              if (el.style.display !== 'none') el.style.display = 'none';
              return;
            } else {
              if (el.style.display !== 'none') el.style.display = 'none';
              return;
            }
          }

          // 3D頭上座標を画面2D座標へ投影（使い回しベクトルで軽量化）
          const headOffset = k.isCrawling ? 1.1 : 1.68;
          _tmpV1.set(k.pos.x, k.pos.y + headOffset, k.pos.z);
          _tmpV2.copy(_tmpV1).applyMatrix4(camera.matrixWorldInverse);
          _tmpV3.copy(_tmpV1).project(camera);
          const camLocal = _tmpV2;
          const proj = _tmpV3;

          const isBehind = camLocal.z > 0;
          const onScreen = !isBehind && Math.abs(proj.x) <= 0.96 && Math.abs(proj.y) <= 0.94;
          if (!onScreen) {
            el.style.display = 'none';
            return;
          }

          let sx = Math.max(75, Math.min(w - 75, (proj.x * 0.5 + 0.5) * w));
          let sy = Math.max(minBubbleY, Math.min(maxBubbleY, (-proj.y * 0.5 + 0.5) * h));
          for (let p = 0; p < placedBubbles.length; p++) {
            const prev = placedBubbles[p];
            if (Math.abs(sx - prev.x) < 130 && Math.abs(sy - prev.y) < 34) {
              sy = Math.max(minBubbleY, prev.y - 36);
            }
          }
          placedBubbles.push({ x: sx, y: sy });
          if (el.style.display !== 'block') el.style.display = 'block';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        });
      }

      // ============================================================
      // 14. Resize & Main Render Loop
      // ============================================================
      function handleResize() {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const scale = IS_MOBILE ? 0.8 : 1.0;
        renderer.setSize(Math.floor(w * scale), Math.floor(h * scale), false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        refreshHudMetrics();
      }
      if (typeof ResizeObserver === 'function') {
        new ResizeObserver(handleResize).observe(container);
      } else {
        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));
      }

      let lastTime = 0;
      let animFrameId = null;

      function updateOutsideEntry(outsideGround) {
        if (!outsideGround || state.elapsedTime <= SCORE.outsideGraceSeconds) {
          state.wasOutsideGround = false;
          return;
        }
        if (state.wasOutsideGround) return;
        state.wasOutsideGround = true;
        state.outsideCount++;
        state.score = Math.max(SCORE.minimum, state.score - SCORE.outsideEntryPenalty);
        state.hudTimer = 0;
        AudioSys.playOutsideWarn();
      }

      function updateScoreForFrame(dt) {
        if (player.isOni) state.oniTime += dt;
        else state.escapeTime += dt;
        const roleRate = player.isOni ? -SCORE.oniPenaltyPerSecond : SCORE.escapePerSecond;
        let points = dt * roleRate;

        if (player.pos.y === 0 && !isInsideGymXZ(player.pos.x, player.pos.z, GYM.climbMargin)) {
          const outsideDuration = Math.min(dt, Math.max(0, state.elapsedTime - SCORE.outsideGraceSeconds));
          state.outsideTime += outsideDuration;
          // Count each second of time penalty once, even if the player is both oni and outside.
          if (!player.isOni) points -= outsideDuration * SCORE.outsidePenaltyPerSecond;
        }
        state.score = Math.max(SCORE.minimum, state.score + points);
      }

      function animate(now) {
        animFrameId = requestAnimationFrame(animate);
        const dt = Math.min(MAX_MOVEMENT_STEP, lastTime ? (now - lastTime) / 1000 : 0.016);
        lastTime = now;

        if (state.phase === 'playing') {
          const roundDt = Math.min(state.timeLeft, Math.max(0, (now - roundFrameTime) / 1000));
          roundFrameTime = Math.max(roundFrameTime, now);
          const movementDt = Math.min(MAX_MOVEMENT_STEP, roundDt);
          state.timeLeft -= roundDt;
          state.elapsedTime += roundDt;
          if (state.tagLockTimer > 0) state.tagLockTimer = Math.max(0, state.tagLockTimer - roundDt);

          // Countdown tick in last 10 seconds
          const sec = Math.ceil(state.timeLeft);
          if (sec <= 10 && sec > 0 && sec < state.lastTickSec) {
            AudioSys.playTick(sec <= 5);
          }
          state.lastTickSec = sec;

          kids.forEach(k => {
            if (k.immuneTimer > 0) {
              k.immuneTimer = Math.max(0, k.immuneTimer - roundDt);
              if (k.immuneTimer === 0) {
                updateKidAppearance(k);
                if (k.isPlayer) AudioSys.playImmuneEnd();
              }
            }
          });

          updateScoreForFrame(roundDt);

          updatePlayer(movementDt);
          for (let i = 1; i < kids.length; i++) {
            if (state.phase !== 'playing') break;
            updateAI(kids[i], movementDt);
          }

          if (state.phase === 'playing') {
            updateCamera(dt);
            camera.updateMatrixWorld();
            updateEdgeArrows();
            updateSpeechBubbles(dt);
            if (!IS_MOBILE) {
              updateHUD();
            } else {
              state.hudTimer -= dt;
              if (state.hudTimer <= 0) {
                updateHUD();
                state.hudTimer = 0.1;
              }
            }

            if (state.timeLeft <= 0) {
              state.timeLeft = 0;
              updateHUD();
              finishGame('timeout');
            }
          }
        } else if (state.phase === 'title' || state.phase === 'result') {
          updateEdgeArrows();
          // Gentle orbital camera preview around the jungle gym
          const t = now * 0.00025;
          camera.position.set(Math.sin(t) * 11.5, 6.2, Math.cos(t) * 11.5);
          camera.lookAt(0, 3.0, 0);
        }

        // Banner auto-hide
        if (state.bannerTimer > 0) {
          state.bannerTimer -= dt;
          if (state.bannerTimer <= 0) {
            bannerEl.classList.remove('show');
          }
        }

        // Update tag burst particles
        for (let i = burstParticles.length - 1; i >= 0; i--) {
          const p = burstParticles[i];
          p.life -= dt;
          p.vel.y -= 9.5 * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.material.opacity = Math.max(0, p.life / 0.65);
          if (p.life <= 0) {
            scene.remove(p.mesh);
            p.mesh.geometry.dispose();
            p.mesh.material.dispose();
            burstParticles.splice(i, 1);
          }
        }

        renderer.render(scene, camera);
      }

      window.onload = function () {
        handleResize();
        resetPositions();
        setOni(kids[1], false);
        updateHUD();
        if (animFrameId) cancelAnimationFrame(animFrameId);
        lastTime = performance.now();
        animate(lastTime);
        startButton.disabled = false;
      };
    })();
