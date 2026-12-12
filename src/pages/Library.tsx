import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, RotateCcw, ScrollText, Search, Sparkles, X } from 'lucide-react';
import { SectionHead } from '../components';
import { explainClassicExcerpt } from '../classic-plain';
import type { ChartResult } from '../core';

type Tianji = {
  book: string;
  h2: string;
  h3: string;
  quote: string;
  t_hms: string;
  bvid: string;
  part: number;
  note: string;
};
type Passage = { volume: string; section: string; anchor: string; text: string };
const CLASSIC_URL =
  'https://zh.wikisource.org/zh-hans/%E7%B4%AB%E5%BE%AE%E6%96%97%E6%95%B8%E5%85%A8%E6%9B%B8/%E5%85%A8%E8%A6%BD';
const PAGE_SIZE = 12;
const QUICK_TERMS = ['紫微', '天机', '太微赋', '化忌', '夫妻', '空宫'];
const sec = (s: string) => s.split(':').reduce((a, b) => a * 60 + Number(b), 0);

function HighlightText({ text, keyword }: { text: string; keyword: string }) {
  const clean = keyword.trim();
  if (!clean) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerKey = clean.toLowerCase();
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let idx = lowerText.indexOf(lowerKey, cursor);
  let keyIdx = 0;
  while (idx !== -1) {
    if (idx > cursor) parts.push(text.slice(cursor, idx));
    parts.push(
      <mark key={keyIdx++} className="search-hit">
        {text.slice(idx, idx + clean.length)}
      </mark>,
    );
    cursor = idx + clean.length;
    idx = lowerText.indexOf(lowerKey, cursor);
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}

export default function Library({
  initialQuery = '',
  initialSeq = 0,
  currentChart = null,
}: {
  initialQuery?: string;
  initialSeq?: number;
  currentChart?: ChartResult | null;
}) {
  const searchId = useId();
  const filterId = useId();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(initialQuery || '紫微');
  const [source, setSource] = useState<'classics' | 'tianji'>('classics');
  const [filterValue, setFilterValue] = useState('');
  const [entries, setEntries] = useState<Tianji[]>([]);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!initialQuery) return;
    setQuery(initialQuery);
    setFilterValue('');
    setPage(1);
  }, [initialQuery, initialSeq]);

  useEffect(() => {
    setFilterValue('');
    setPage(1);
    setLoadError(false);
    const cached = (source === 'tianji' && entries.length > 0) || (source === 'classics' && passages.length > 0);
    if (cached) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const url = source === 'tianji' ? './data/tianji.json' : './data/quanshu-wikisource.json';
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data) || !data.length) throw Error();
        if (source === 'tianji') setEntries(data);
        else setPassages(data);
        setLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadError(true);
        }
      });
    return () => controller.abort();
  }, [source, entries.length, passages.length, retry]);

  const classicVolumes = useMemo(() => {
    const seen = new Set<string>();
    for (const p of passages) if (p.volume) seen.add(p.volume);
    return [...seen];
  }, [passages]);

  const tianjiTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) if (e.h2) counts.set(e.h2, (counts.get(e.h2) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [entries]);

  const chartTerms = useMemo(() => {
    if (!currentChart) return [];
    const terms: { label: string; q: string }[] = [];
    const seen = new Set<string>();
    const add = (label: string, q: string) => {
      if (!q || seen.has(q)) return;
      seen.add(q);
      terms.push({ label, q });
    };
    const ming = currentChart.chart.palaces.find((p) => p.isMingGong);
    if (ming) {
      const mingMajors = ming.stars.filter((s) => s.type === 'major');
      for (const s of mingMajors) add(`命宫 · ${s.name}`, s.name);
      if (!mingMajors.length && ming.borrowedStars?.length) {
        add(`对宫借参 · ${ming.borrowedStars[0]}`, ming.borrowedStars[0]);
      }
    }
    for (const p of currentChart.chart.palaces) {
      for (const s of p.stars) {
        if (s.siHua && terms.length < 6) {
          add(`化${s.siHua} · ${s.name}`, s.name);
        }
      }
    }
    return terms.slice(0, 6);
  }, [currentChart]);

  const trimmedQuery = query.trim();
  const hasSearchOrFilter = Boolean(trimmedQuery || filterValue);

  const hits = useMemo(() => {
    if (!hasSearchOrFilter) return [];
    const qLower = trimmedQuery.toLowerCase();
    return passages.filter((x) => {
      if (filterValue && x.volume !== filterValue) return false;
      if (!qLower) return true;
      return `${x.text} ${x.section}`.toLowerCase().includes(qLower);
    });
  }, [trimmedQuery, filterValue, hasSearchOrFilter, passages]);

  const teacher = useMemo(() => {
    if (!hasSearchOrFilter) return [];
    const qLower = trimmedQuery.toLowerCase();
    return entries.filter((x) => {
      if (filterValue && x.h2 !== filterValue) return false;
      if (!qLower) return true;
      return `${x.quote}${x.h2}${x.h3}${x.note || ''}`.toLowerCase().includes(qLower);
    });
  }, [trimmedQuery, filterValue, hasSearchOrFilter, entries]);

  const totalCount = source === 'classics' ? hits.length : teacher.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;

  const changePage = (next: number) => {
    const clamped = Math.max(1, Math.min(totalPages, next));
    setPage(clamped);
    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applySearch = (nextQuery: string) => {
    setQuery(nextQuery);
    setPage(1);
  };

  const filterOptions = source === 'classics' ? classicVolumes : tianjiTopics;
  const loadedCount = source === 'classics' ? passages.length : entries.length;

  return (
    <div className="page-stack">
      <SectionHead
        eyebrow="THE LIBRARY"
        title="资料与典籍"
        description="从原文开始，找到值得继续追问的线索。"
      />

      <div className="card page-stack" style={{ gap: '0.95rem' }}>
        <div>
          <span className="eyebrow">READ · TRACE · LEARN</span>
          <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>让每一种说法都能找到出处。</h2>
          <p className="secondary small">
            检索维基文库《紫微斗数全书》与开源仓库《天纪》语料，回到原始页面或视频核对上下文。
          </p>
        </div>

        <div className="library-toolbar">
          <div className="segmented-group library-source-group" role="group" aria-label="切换文献来源">
            <button
              type="button"
              className={`seg-btn ${source === 'classics' ? 'active' : ''}`}
              aria-pressed={source === 'classics'}
              onClick={() => setSource('classics')}
            >
              <BookOpen size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
              维基文库《全书》
            </button>
            <button
              type="button"
              className={`seg-btn ${source === 'tianji' ? 'active' : ''}`}
              aria-pressed={source === 'tianji'}
              onClick={() => setSource('tianji')}
            >
              <ScrollText size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
              《天纪》语料
            </button>
          </div>

          <div className="library-controls-row">
            <search className="library-search-box">
              <label htmlFor={searchId} className="visually-hidden">
                搜索星曜、宫位或关键词
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.6 }}
                />
                <input
                  id={searchId}
                  type="search"
                  className="input"
                  style={{ paddingLeft: 36, paddingRight: trimmedQuery ? 38 : undefined }}
                  value={query}
                  onChange={(e) => applySearch(e.target.value)}
                  placeholder="搜索星曜、宫位或关键词"
                />
                {trimmedQuery ? (
                  <button
                    type="button"
                    className="search-clear-btn"
                    aria-label="清空搜索词"
                    onClick={() => applySearch('')}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </search>

            <div className="library-filter-box">
              <label htmlFor={filterId} className="visually-hidden">
                {source === 'classics' ? '按卷次筛选' : '按专题筛选'}
              </label>
              <select
                id={filterId}
                className="select"
                value={filterValue}
                disabled={filterOptions.length === 0}
                onChange={(e) => {
                  setFilterValue(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{source === 'classics' ? '全部卷次' : '全部专题'}</option>
                {filterOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="btn-row" style={{ gap: '0.45rem' }}>
          <span className="small muted">常用词：</span>
          {QUICK_TERMS.map((term) => (
            <button
              key={term}
              type="button"
              className={`btn btn-sm ${trimmedQuery === term ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => applySearch(term)}
            >
              {term}
            </button>
          ))}
        </div>

        {chartTerms.length > 0 ? (
          <div className="card-subtle btn-row" style={{ gap: '0.45rem', padding: '0.65rem 0.85rem' }}>
            <span className="small" style={{ fontWeight: 700, color: 'var(--accent-strong)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Sparkles size={13} aria-hidden="true" /> 联动当前命盘：
            </span>
            {chartTerms.map((item) => (
              <button
                key={item.label}
                type="button"
                className={`btn btn-sm ${trimmedQuery === item.q ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => applySearch(item.q)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div ref={resultsTopRef} />

      {loadError ? (
        <div role="alert" className="field-error" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span>资料读取失败，可能是本地静态语料文件暂时未能响应。</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>
            <RotateCcw size={14} aria-hidden="true" /> 重新加载
          </button>
        </div>
      ) : loading ? (
        <div className="page-stack" style={{ gap: '0.85rem' }}>
          <div role="status" className="small secondary">
            正在加载{source === 'classics' ? '《紫微斗数全书》' : '《天纪》'}本地语料…
          </div>
          <div className="split-grid-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="card skeleton-card" aria-hidden="true">
                <div className="skeleton-line short" />
                <div className="skeleton-line medium" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
              </div>
            ))}
          </div>
        </div>
      ) : !hasSearchOrFilter ? (
        <div className="card-subtle small" role="status">
          输入星曜、宫位或关键词，或选择上方「常用词 / 卷次筛选」开始检索（共收录 {loadedCount} 条）。
        </div>
      ) : source === 'classics' ? (
        <>
          <div className="btn-row" style={{ justifyContent: 'space-between' }}>
            <span role="status" className="small secondary">
              {trimmedQuery ? `搜索“${trimmedQuery}”` : '按卷浏览'}
              {filterValue ? `（${filterValue}）` : ''} · 共 <strong>{hits.length}</strong> 条结果
              {hits.length > 0 ? `，当前第 ${safePage}/${totalPages} 页` : ''}
            </span>
            <span className="small muted">维基文库简体显示版本 · 收录 {passages.length} 条片段</span>
          </div>
          <div className="split-grid-2">
            {hits.slice(startIdx, startIdx + PAGE_SIZE).map((h, i) => {
              const decoded = explainClassicExcerpt(h.text, h.section, 'quanshu');
              return (
                <article className="card page-stack" style={{ gap: '0.6rem' }} key={`${h.anchor}-${startIdx + i}`}>
                  <div className="eyebrow" style={{ marginBottom: 0 }}>
                    <BookOpen size={13} aria-hidden="true" /> {h.volume}
                  </div>
                  <h3 style={{ fontSize: '1.08rem' }}>
                    <HighlightText text={h.section} keyword={trimmedQuery} />
                  </h3>
                  <p className="small secondary" style={{ lineHeight: 1.72 }}>
                    <HighlightText text={h.text} keyword={trimmedQuery} />
                  </p>
                  <div className="reading-block">
                    <div className="reading-block-title">白话解释</div>
                    <p className="small" style={{ lineHeight: 1.7 }}>
                      {decoded.plain}
                    </p>
                    {decoded.terms.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.25rem' }}>
                        {decoded.terms.map((t) => (
                          <span key={t.term} className="meta-pill" style={{ whiteSpace: 'normal', lineHeight: 1.45 }}>
                            <strong>{t.term}</strong>：{t.gloss}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                    <span className="small muted">《紫微斗数全书》</span>
                    <a href={`${CLASSIC_URL}#${encodeURIComponent(h.anchor)}`} target="_blank" rel="noreferrer" className="small">
                      核对原文 <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
          {passages.length > 0 && !hits.length ? (
            <div className="card-subtle small">没有找到相关段落。可点击清空筛选，或试试“紫微”“天机”“命宫”。</div>
          ) : null}
        </>
      ) : (
        <>
          <div className="btn-row" style={{ justifyContent: 'space-between' }}>
            <span role="status" className="small secondary">
              {trimmedQuery ? `搜索“${trimmedQuery}”` : '按专题浏览'}
              {filterValue ? `（${filterValue}）` : ''} · 共 <strong>{teacher.length}</strong> 条结果
              {teacher.length > 0 ? `，当前第 ${safePage}/${totalPages} 页` : ''}
            </span>
            <span className="small muted">仅供非商业学习 · CC BY-NC-SA 4.0（共 {entries.length} 条）</span>
          </div>
          <div className="split-grid-2">
            {teacher.slice(startIdx, startIdx + PAGE_SIZE).map((item, i) => {
              const decoded = explainClassicExcerpt(item.quote, `${item.h2} ${item.h3 || ''}`, 'tianji');
              return (
                <article className="card page-stack" style={{ gap: '0.6rem' }} key={`${item.bvid}-${item.part}-${item.t_hms}-${startIdx + i}`}>
                  <div className="eyebrow" style={{ marginBottom: 0 }}>
                    <ScrollText size={13} aria-hidden="true" /> 《天纪》· <HighlightText text={item.h2} keyword={trimmedQuery} />
                  </div>
                  <h3 style={{ fontSize: '1.08rem' }}>
                    <HighlightText text={item.h3 || item.h2} keyword={trimmedQuery} />
                  </h3>
                  <p className="small" style={{ lineHeight: 1.72 }}>
                    “<HighlightText text={item.quote} keyword={trimmedQuery} />”
                  </p>
                  {item.note ? (
                    <p className="small muted">
                      <HighlightText text={item.note} keyword={trimmedQuery} />
                    </p>
                  ) : null}
                  <div className="reading-block">
                    <div className="reading-block-title">白话重点拆解</div>
                    <p className="small" style={{ lineHeight: 1.7 }}>
                      {decoded.plain}
                    </p>
                    {decoded.terms.length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.25rem' }}>
                        {decoded.terms.map((t) => (
                          <span key={t.term} className="meta-pill" style={{ whiteSpace: 'normal', lineHeight: 1.45 }}>
                            <strong>{t.term}</strong>：{t.gloss}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                    <span className="small mono muted">{item.t_hms}</span>
                    <a
                      href={`https://www.bilibili.com/video/${item.bvid}?p=${item.part}&t=${sec(item.t_hms)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="small"
                    >
                      回到视频 <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
          {entries.length > 0 && !teacher.length ? (
            <div className="card-subtle small">没有找到相关语料，请清空筛选或尝试其他关键词。</div>
          ) : null}
        </>
      )}

      {!loading && !loadError && totalCount > PAGE_SIZE ? (
        <nav className="pagination-bar" aria-label="典籍检索分页">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safePage <= 1}
            onClick={() => changePage(safePage - 1)}
          >
            <ChevronLeft size={15} aria-hidden="true" /> 上一页
          </button>
          <span className="small secondary mono">
            第 {safePage} / {totalPages} 页 · 共 {totalCount} 条
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safePage >= totalPages}
            onClick={() => changePage(safePage + 1)}
          >
            下一页 <ChevronRight size={15} aria-hidden="true" />
          </button>
        </nav>
      ) : null}

      <p className="field-hint">
        《紫微斗数全书》来自
        <a href={CLASSIC_URL} target="_blank" rel="noreferrer">
          维基文库
        </a>
        的简体显示版本，已分段以便检索；并非影印本，请回到原页面核对上下文。《天纪》引文著作权归原权利人，本站按上游提供的非商业学习许可展示。
        <a href="./data/TIANJI-LICENSE.md" target="_blank" rel="noreferrer">
          查看许可
        </a>
      </p>
    </div>
  );
}
