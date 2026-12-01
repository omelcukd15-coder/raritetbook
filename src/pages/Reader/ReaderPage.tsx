import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  List,
  Quote,
  Settings,
  X,
} from 'lucide-react';
import type { BookChapter, FullBookData, ReaderSettings } from '../../types/library';
import { loadFullBook } from '../../services/catalogService';
import {
  getBookProgress,
  getReaderSettings,
  saveBookProgress,
  saveReaderSettings,
} from '../../services/storageAndSync';
import { QuoteCardModal } from '../../components/QuoteCardModal/QuoteCardModal';

// Безопасный рендеринг инлайн-разметки (<em>, <strong>) без dangerouslySetInnerHTML (100% защита от DOM XSS)
function renderSafeRichText(htmlStr: string): React.ReactNode[] {
  const tokens = htmlStr.split(/(<\/?(?:em|strong)>)/g);
  const out: React.ReactNode[] = [];
  let italic = false;
  let bold = false;
  tokens.forEach((tok, idx) => {
    if (tok === '<em>') italic = true;
    else if (tok === '</em>') italic = false;
    else if (tok === '<strong>') bold = true;
    else if (tok === '</strong>') bold = false;
    else if (tok) {
      let node: React.ReactNode = tok;
      if (italic) node = <em key={`i-${idx}`}>{node}</em>;
      if (bold) node = <strong key={`b-${idx}`}>{node}</strong>;
      out.push(<React.Fragment key={idx}>{node}</React.Fragment>);
    }
  });
  return out;
}

function getViewportHeight(): number {
  return window.visualViewport?.height || window.innerHeight || 800;
}

function computeNeededScrollForText(textEndEl: HTMLDivElement | null): number {
  if (textEndEl) {
    const endY = textEndEl.getBoundingClientRect().top + window.scrollY;
    const mobileNavAllowance = window.innerWidth <= 820 ? 64 : 0;
    return endY - (getViewportHeight() - mobileNavAllowance) + 18;
  }
  return document.documentElement.scrollHeight - getViewportHeight();
}

function computeEffectiveScrollRatio(textEndEl: HTMLDivElement | null): number {
  const needed = computeNeededScrollForText(textEndEl);
  // Если весь текст главы уже помещается на экране без прокрутки — глава прочитана (1.0)!
  if (needed <= 28) return 1;
  // Если читатель дошёл до последних строк текста главы (с допуском 48px) — фиксируем 1.0!
  if (needed - window.scrollY <= 48) return 1;
  return Math.min(1, Math.max(0, window.scrollY / needed));
}

function computeChapterWeights(chapters: BookChapter[]): number[] {
  if (!chapters.length) return [1];
  return chapters.map((ch) => {
    let chars = 0;
    for (const blk of ch.content || []) {
      chars += (blk.text || '').length;
    }
    return Math.max(120, chars);
  });
}

function calcBookPercent(chIndex: number, ratio: number, weights: number[]): number {
  const totalChapters = Math.max(1, weights.length);
  const clampedCh = Math.max(0, Math.min(totalChapters - 1, chIndex));
  const clampedRatio = Math.min(1, Math.max(0, ratio));

  // На последней главе при достижении конца текста всегда гарантируем честные 100%!
  if (clampedCh >= totalChapters - 1 && clampedRatio >= 0.94) {
    return 100;
  }

  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  let beforeWeight = 0;
  for (let i = 0; i < clampedCh; i++) {
    beforeWeight += weights[i];
  }
  const currentWeight = weights[clampedCh] * clampedRatio;
  const rawPct = Math.round(((beforeWeight + currentWeight) / totalWeight) * 100);

  // До последней главы не показываем 100% авансом (максимум 99%), минимум 1% для начатой книги
  return Math.min(99, Math.max(1, rawPct));
}

export const ReaderPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();

  const [book, setBook] = useState<FullBookData | null>(null);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [settings, setSettings] = useState<ReaderSettings>(getReaderSettings);
  const [bookmark, setBookmark] = useState<{
    chapterIndex: number;
    scrollRatio: number;
    excerpt: string;
    createdAt: number;
  } | null>(null);

  const [tocOpen, setTocOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState('');
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [error, setError] = useState('');

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoringScrollRef = useRef(true);
  const textEndRef = useRef<HTMLDivElement | null>(null);
  const latestStateRef = useRef({ chapterIdx: 0, scrollRatio: 0 });

  const chapterWeights = useMemo(
    () => computeChapterWeights(book?.chapters || []),
    [book]
  );

  // Отключаем глобальный CSS smooth-scroll внутри читалки, чтобы смена глав не вызывала ложных скачков %
  useEffect(() => {
    const prevBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    return () => {
      document.documentElement.style.scrollBehavior = prevBehavior;
    };
  }, []);

  // Загрузка книги + точное восстановление позиции чтения без сброса прогресса
  useEffect(() => {
    let cancelled = false;
    restoringScrollRef.current = true;

    loadFullBook(slug)
      .then(({ book: full }) => {
        if (cancelled) return;
        setBook(full);
        document.title = `${full.title} — Чтение | RaritetBook.ru`;

        const saved = getBookProgress(slug);
        if (saved?.bookmark) {
          setBookmark(saved.bookmark);
        } else {
          setBookmark(null);
        }

        const urlCh = searchParams.get('ch');
        if (urlCh !== null) {
          const parsed = Math.max(0, Math.min(full.chapters.length - 1, parseInt(urlCh, 10) || 0));
          setChapterIdx(parsed);
          setScrollRatio(0);
          latestStateRef.current = { chapterIdx: parsed, scrollRatio: 0 };
          requestAnimationFrame(() => {
            window.scrollTo(0, 0);
            setTimeout(() => {
              if (!cancelled) restoringScrollRef.current = false;
            }, 140);
          });
        } else if (saved) {
          const validCh = Math.max(0, Math.min(full.chapters.length - 1, saved.chapterIndex));
          const initialRatio =
            saved.percent >= 100 && validCh >= full.chapters.length - 1
              ? 1
              : Math.min(1, Math.max(0, Number(saved.scrollRatio) || 0));
          setChapterIdx(validCh);
          setScrollRatio(initialRatio);
          latestStateRef.current = { chapterIdx: validCh, scrollRatio: initialRatio };

          requestAnimationFrame(() => {
            setTimeout(() => {
              if (cancelled) return;
              const needed = Math.max(0, computeNeededScrollForText(textEndRef.current));
              if (needed > 28 && initialRatio > 0) {
                window.scrollTo(0, Math.round(initialRatio * needed));
              } else {
                window.scrollTo(0, 0);
              }
              setTimeout(() => {
                if (!cancelled) restoringScrollRef.current = false;
              }, 120);
            }, 60);
          });
        } else {
          setChapterIdx(0);
          setScrollRatio(0);
          latestStateRef.current = { chapterIdx: 0, scrollRatio: 0 };
          requestAnimationFrame(() => {
            window.scrollTo(0, 0);
            setTimeout(() => {
              if (!cancelled) restoringScrollRef.current = false;
            }, 120);
          });
        }
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Ошибка открытия книги');
      });

    return () => {
      cancelled = true;
    };
  }, [slug, searchParams]);

  // Начисление и дебаунс сохранения прогресса
  const persistPosition = useCallback(
    (chIndex: number, ratio: number, customBookmark = bookmark, immediate = false) => {
      if (!book) return;
      const overall = calcBookPercent(chIndex, ratio, chapterWeights);
      saveBookProgress(
        {
          slug: book.slug,
          chapterIndex: chIndex,
          scrollRatio: Number(ratio.toFixed(3)),
          percent: overall,
          bookmark: customBookmark,
          updatedAt: Date.now(),
        },
        immediate
      );
    },
    [book, bookmark, chapterWeights]
  );

  // Автопроверка после рендера главы: если глава короткая и целиком видна на экране без прокрутки, сразу засчитываем её (100% на одноглавной книге или финале!)
  useEffect(() => {
    if (!book) return;
    const t = setTimeout(() => {
      if (restoringScrollRef.current) return;
      const ratio = computeEffectiveScrollRatio(textEndRef.current);
      setScrollRatio(ratio);
      latestStateRef.current = { chapterIdx, scrollRatio: ratio };
      persistPosition(chapterIdx, ratio);
    }, 320);
    return () => clearTimeout(t);
  }, [book, chapterIdx, settings.fontSize, settings.lineHeight, settings.columnWidth, persistPosition]);

  useEffect(() => {
    const syncSettings = () => setSettings(getReaderSettings());
    window.addEventListener('raritetbook:settings-updated', syncSettings);
    return () => window.removeEventListener('raritetbook:settings-updated', syncSettings);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      if (restoringScrollRef.current || !book) return;
      const ratio = computeEffectiveScrollRatio(textEndRef.current);
      setScrollRatio(ratio);
      latestStateRef.current = { chapterIdx, scrollRatio: ratio };

      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        persistPosition(chapterIdx, ratio);
      }, 350);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
        // При уходе со страницы читалки мгновенно сохраняем актуальный процент без потерь дебаунса
        const st = latestStateRef.current;
        persistPosition(st.chapterIdx, st.scrollRatio, bookmark, true);
      }
    };
  }, [book, chapterIdx, bookmark, persistPosition]);

  // Отслеживание выделенного читателем текста для создания открытки-цитаты в 1 клик
  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection()?.toString().trim() || '';
      if (sel.length >= 12 && sel.length <= 600) {
        setSelectedQuote(sel);
      } else if (sel.length === 0) {
        setSelectedQuote('');
      }
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, []);

  const updateSettings = (patch: Partial<ReaderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReaderSettings(next);
      return next;
    });
  };

  const goToChapter = (idx: number) => {
    if (!book) return;
    const clamped = Math.max(0, Math.min(book.chapters.length - 1, idx));
    restoringScrollRef.current = true;
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    setChapterIdx(clamped);
    setScrollRatio(0);
    latestStateRef.current = { chapterIdx: clamped, scrollRatio: 0 };
    setTocOpen(false);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      setTimeout(() => {
        restoringScrollRef.current = false;
        const freshRatio = computeEffectiveScrollRatio(textEndRef.current);
        setScrollRatio(freshRatio);
        latestStateRef.current = { chapterIdx: clamped, scrollRatio: freshRatio };
        persistPosition(clamped, freshRatio, bookmark, true);
      }, 90);
    });
  };

  const toggleBookmark = () => {
    if (!book) return;
    const isSameChapter = bookmark && bookmark.chapterIndex === chapterIdx;
    if (isSameChapter) {
      setBookmark(null);
      persistPosition(chapterIdx, scrollRatio, null, true);
    } else {
      const ch = book.chapters[chapterIdx];
      const sampleText = ch?.content?.[0]?.text?.slice(0, 90) || ch?.title || '';
      const nextBm = {
        chapterIndex: chapterIdx,
        scrollRatio,
        excerpt: `${ch.title}: ${sampleText}…`,
        createdAt: Date.now(),
      };
      setBookmark(nextBm);
      persistPosition(chapterIdx, scrollRatio, nextBm, true);
    }
  };

  const openQuoteGenerator = () => {
    if (selectedQuote) {
      setQuoteModalOpen(true);
      return;
    }
    const ch = book?.chapters[chapterIdx];
    const fallback =
      ch?.content.find((b) => b.text.length > 45)?.text.slice(0, 280) ||
      book?.description ||
      'Старинные книги. Вечные знания.';
    setSelectedQuote(fallback);
    setQuoteModalOpen(true);
  };

  if (error) {
    return (
      <div className="rb-container" style={{ padding: '48px 20px', textAlign: 'center' }}>
        <h2>Не удалось открыть произведение</h2>
        <p style={{ color: 'var(--text-muted)' }}>{error}</p>
        <Link to="/catalog" className="rb-btn rb-btn--gold">В каталог</Link>
      </div>
    );
  }

  if (!book) {
    return (
      <div
        className={`rb-reader-shell rb-reader-shell--${settings.theme}`}
        style={{ alignItems: 'center', justifyContent: 'center', padding: 32 }}
      >
        <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.4rem' }}>
          Раскрываем том…
        </div>
      </div>
    );
  }

  const chapter = book.chapters[chapterIdx] || book.chapters[0];
  const overallPercent = calcBookPercent(chapterIdx, scrollRatio, chapterWeights);
  const hasBookmarkHere = bookmark?.chapterIndex === chapterIdx;

  return (
    <div className={`rb-reader-shell rb-reader-shell--${settings.theme}`}>
      {/* Верхняя панель читалки с встроенной полосой прогресса */}
      <header className="rb-reader-topbar" style={{ flexWrap: 'wrap', paddingBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', paddingBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <Link
              to={`/book/${book.slug}`}
              className="rb-btn rb-btn--sm"
              style={{ padding: '6px 10px', flexShrink: 0 }}
              title="К карточке книги"
              onClick={() => persistPosition(chapterIdx, scrollRatio, bookmark, true)}
            >
              <ArrowLeft size={17} />
            </Link>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '1.08rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {book.title}
              </div>
              <div
                style={{
                  fontSize: '0.73rem',
                  color: 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {book.authorShort} • Гл. {chapterIdx + 1}/{book.chapters.length} • {overallPercent}%
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="rb-btn rb-btn--sm"
              onClick={() => setTocOpen(true)}
              title="Оглавление"
            >
              <List size={17} />
              <span className="rb-hide-xs">Главы</span>
            </button>

            <button
              type="button"
              className="rb-btn rb-btn--sm"
              onClick={toggleBookmark}
              title="Закладка на книгу"
              style={{ borderColor: hasBookmarkHere ? 'var(--gold-bright)' : undefined }}
            >
              {hasBookmarkHere ? <BookmarkCheck size={17} color="var(--gold-bright)" /> : <Bookmark size={17} />}
            </button>

            <button
              type="button"
              className="rb-btn rb-btn--sm"
              onClick={openQuoteGenerator}
              title="Создать открытку с цитатой"
            >
              <Quote size={16} />
            </button>

            <button
              type="button"
              className="rb-btn rb-btn--sm"
              onClick={() => setSettingsOpen(true)}
              title="Настройки шрифта и темы"
            >
              <Settings size={17} />
            </button>
          </div>
        </div>

        {/* Тонкая золотая полоса общего прогресса */}
        <div style={{ width: 'calc(100% + 32px)', margin: '0 -16px', height: 3, background: 'rgba(0,0,0,0.28)' }}>
          <div
            style={{
              height: '100%',
              width: `${overallPercent}%`,
              background: 'linear-gradient(90deg, #b9955b, #dfc089)',
              transition: 'width 0.15s ease',
            }}
          />
        </div>
      </header>

      {/* Плавающая кнопка создания цитаты при выделении текста */}
      {selectedQuote && !quoteModalOpen && (
        <div
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 95,
          }}
        >
          <button
            type="button"
            className="rb-btn rb-btn--gold"
            onClick={() => setQuoteModalOpen(true)}
          >
            <Quote size={16} /> Создать открытку с цитатой
          </button>
        </div>
      )}

      {/* Основная текстовая колонка */}
      <article
        className={`rb-reader-content rb-reader-content--${settings.columnWidth}`}
        style={{
          fontSize: `${settings.fontSize}px`,
          lineHeight: settings.lineHeight,
          fontFamily:
            settings.fontFamily === 'serif' ? 'var(--font-reader-serif)' : 'var(--font-ui)',
        }}
      >
        <h1 className="rb-reader-chapter-title">{chapter.title}</h1>

        {chapter.content.map((blk, i) => {
          if (blk.type === 'epigraph') {
            return (
              <blockquote key={i} className="rb-reader-epigraph">
                {blk.text}
              </blockquote>
            );
          }
          if (blk.type === 'subtitle') {
            return (
              <h2
                key={i}
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '1.35em',
                  textAlign: 'center',
                  margin: '1.3em 0 0.7em',
                }}
              >
                {blk.text}
              </h2>
            );
          }
          if (blk.type === 'poem') {
            const stanzas = blk.stanzas || [blk.text.split('\n')];
            return (
              <div key={i} className="rb-reader-poem">
                {stanzas.map((st, si) => (
                  <div key={si} className="rb-reader-stanza">
                    {st.map((v, vi) => (
                      <div key={vi} className="rb-reader-verse">
                        {v}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            );
          }
          if (blk.html) {
            return (
              <p key={i} className="rb-reader-p">
                {renderSafeRichText(blk.html)}
              </p>
            );
          }
          return (
            <p key={i} className="rb-reader-p">
              {blk.text}
            </p>
          );
        })}

        {/* Точный маркер конца текста главы (до кнопок навигации и нижних отступов) */}
        <div ref={textEndRef} aria-hidden="true" style={{ height: 1 }} />

        {/* Нижняя навигация между главами */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginTop: 44,
            paddingTop: 22,
            borderTop: '1px solid rgba(130, 100, 60, 0.35)',
          }}
        >
          <button
            type="button"
            className="rb-btn"
            disabled={chapterIdx <= 0}
            onClick={() => goToChapter(chapterIdx - 1)}
          >
            <ArrowLeft size={16} /> Предыдущая
          </button>

          <span style={{ fontSize: '0.85rem', opacity: 0.75 }}>
            Глава {chapterIdx + 1} из {book.chapters.length}
          </span>

          <button
            type="button"
            className="rb-btn rb-btn--gold"
            disabled={chapterIdx >= book.chapters.length - 1}
            onClick={() => goToChapter(chapterIdx + 1)}
          >
            Следующая <ArrowRight size={16} />
          </button>
        </div>
      </article>

      {/* ПАНЕЛЬ ОГЛАВЛЕНИЯ И ЗАКЛАДКИ */}
      {tocOpen && (
        <div className="rb-drawer-backdrop rb-drawer-backdrop--bottom" onClick={() => setTocOpen(false)}>
          <div className="rb-drawer rb-drawer--bottom" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '16px 18px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <strong style={{ fontFamily: 'var(--font-heading)', fontSize: '1.35rem' }}>
                Содержание ({book.chapters.length})
              </strong>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {bookmark && (
              <div style={{ padding: '12px 18px', background: 'rgba(185, 149, 91, 0.12)', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.76rem', color: 'var(--gold-bright)', marginBottom: 4 }}>
                  Активная закладка:
                </div>
                <button
                  type="button"
                  className="rb-btn rb-btn--sm"
                  style={{ width: '100%', justifyContent: 'flex-start', overflow: 'hidden' }}
                  onClick={() => {
                    const bmCh = bookmark.chapterIndex;
                    const bmRatio = bookmark.scrollRatio;
                    restoringScrollRef.current = true;
                    setChapterIdx(bmCh);
                    setScrollRatio(bmRatio);
                    latestStateRef.current = { chapterIdx: bmCh, scrollRatio: bmRatio };
                    setTocOpen(false);
                    requestAnimationFrame(() => {
                      setTimeout(() => {
                        const maxS = Math.max(0, computeNeededScrollForText(textEndRef.current));
                        window.scrollTo(0, Math.round(bmRatio * maxS));
                        setTimeout(() => {
                          restoringScrollRef.current = false;
                        }, 100);
                      }, 80);
                    });
                  }}
                >
                  <BookmarkCheck size={15} color="var(--gold-bright)" />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{bookmark.excerpt}</span>
                </button>
              </div>
            )}

            <div style={{ overflowY: 'auto', padding: '8px 0', flex: 1 }}>
              {book.toc.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => goToChapter(idx)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 18px',
                    border: 'none',
                    borderLeft: idx === chapterIdx ? '3px solid var(--gold)' : '3px solid transparent',
                    background: idx === chapterIdx ? 'rgba(185, 149, 91, 0.16)' : 'transparent',
                    color: idx === chapterIdx ? 'var(--gold-bright)' : 'var(--text-main)',
                    fontSize: '0.92rem',
                  }}
                >
                  {t.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ПАНЕЛЬ НАСТРОЕК ЧИТАЛКИ (на смартфоне открывается снизу как удобный bottom-sheet!) */}
      {settingsOpen && (
        <div className="rb-drawer-backdrop rb-drawer-backdrop--bottom" onClick={() => setSettingsOpen(false)}>
          <div className="rb-drawer rb-drawer--bottom" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '16px 18px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <strong style={{ fontFamily: 'var(--font-heading)', fontSize: '1.35rem' }}>
                Настройки чтения
              </strong>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 18, overflowY: 'auto' }}>
              {/* Темы */}
              <div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>Цветовая тема</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {(
                    [
                      ['parchment', 'Старинная бумага', '#E5D2B2', '#241A11'],
                      ['day', 'День', '#FAF7F2', '#1F1C18'],
                      ['night', 'Ночь', '#141210', '#E4D8C6'],
                    ] as const
                  ).map(([id, label, bg, fg]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateSettings({ theme: id })}
                      style={{
                        padding: '11px 8px',
                        borderRadius: 8,
                        background: bg,
                        color: fg,
                        border:
                          settings.theme === id ? '2px solid var(--gold-bright)' : '1px solid var(--border)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Размер шрифта 14..24 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                  <span>Размер шрифта</span>
                  <strong style={{ color: 'var(--gold-bright)' }}>{settings.fontSize} px</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="rb-btn rb-btn--sm"
                    onClick={() => updateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })}
                  >
                    А−
                  </button>
                  <input
                    type="range"
                    min={14}
                    max={24}
                    value={settings.fontSize}
                    onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                    style={{ flex: 1, accentColor: '#b9955b' }}
                  />
                  <button
                    type="button"
                    className="rb-btn rb-btn--sm"
                    onClick={() => updateSettings({ fontSize: Math.min(24, settings.fontSize + 1) })}
                  >
                    А+
                  </button>
                </div>
              </div>

              {/* Гарнитура */}
              <div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>Гарнитура</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className={`rb-chip ${settings.fontFamily === 'serif' ? 'rb-chip--active' : ''}`}
                    onClick={() => updateSettings({ fontFamily: 'serif' })}
                  >
                    С засечками (Georgia)
                  </button>
                  <button
                    type="button"
                    className={`rb-chip ${settings.fontFamily === 'sans' ? 'rb-chip--active' : ''}`}
                    onClick={() => updateSettings({ fontFamily: 'sans' })}
                  >
                    Без засечек (Inter)
                  </button>
                </div>
              </div>

              {/* Межстрочный интервал */}
              <div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>Межстрочный интервал</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {(
                    [
                      [1.48, 'Плотный'],
                      [1.72, 'Комфортный'],
                      [1.95, 'Свободный'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`rb-chip ${Math.abs(settings.lineHeight - val) < 0.05 ? 'rb-chip--active' : ''}`}
                      onClick={() => updateSettings({ lineHeight: val })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ширина колонки */}
              <div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>Ширина полосы набора</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {(
                    [
                      ['narrow', 'Узкая'],
                      ['medium', 'Книжная'],
                      ['wide', 'Широкая'],
                    ] as const
                  ).map(([w, label]) => (
                    <button
                      key={w}
                      type="button"
                      className={`rb-chip ${settings.columnWidth === w ? 'rb-chip--active' : ''}`}
                      onClick={() => updateSettings({ columnWidth: w })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {quoteModalOpen && (
        <QuoteCardModal
          quote={selectedQuote}
          bookTitle={book.title}
          authorShort={book.authorShort}
          slug={book.slug}
          onClose={() => setQuoteModalOpen(false)}
        />
      )}
    </div>
  );
};
