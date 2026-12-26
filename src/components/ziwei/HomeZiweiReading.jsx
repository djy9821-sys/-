/**
 * 首页紫微简报的正文：这一层走到哪一宫、逢吉还是逢凶、书上的原话（点书名就在当前页翻到藏经阁那一条）、
 * 「几层一起看」、依据。要说的话都在 utils/ziweiBrief.js 里算好了，这里只管摆出来。
 */
import React from 'react';
import OpenInCangjing from '../common/OpenInCangjing';

/** 「几层一起看」里能点的四层：点了就切到上面对应的那一页。 */
const PERIOD_OF_LAYER = Object.freeze({ yearly: 'yearly', monthly: 'monthly', daily: 'daily', hourly: 'hourly' });
const palaceLabel = (name) => (!name ? '' : name.endsWith('宫') ? name : `${name}宫`);

const Tone = ({ tone, label }) => (label ? <span className={`fortune-tone fortune-tone--${tone}`}>{label}</span> : null);

const SourceLink = ({ source }) => (
  <OpenInCangjing
    entryId={source.id}
    label={source.title}
    wrapperClassName="fortune-quote-source"
    className="fortune-quote-link"
    testId="fortune-source-open"
  />
);

const Quote = ({ item }) => (
  <li className={`fortune-quote fortune-quote--${item.tone}`} data-testid="fortune-quote" data-tone={item.tone}>
    {item.lead && <p className="fortune-quote-lead">{item.lead}</p>}
    {item.quote && <p className="fortune-quote-original">「{item.quote}」</p>}
    <p className="fortune-quote-plain">{item.quote ? `${item.plain}。` : item.plain}</p>
    <SourceLink source={item.source} />
  </li>
);

const Block = ({ block }) => (
  <article className={`fortune-block fortune-block--${block.tone}`} data-testid="fortune-block" data-block={block.key} data-tone={block.tone}>
    <header className="fortune-block-header">
      <h4>{block.headline}</h4>
      <Tone tone={block.tone} label={block.toneLabel} />
    </header>
    <p className="fortune-basis">{block.basis}</p>
    {block.quotes.length > 0 && (
      <>
        <p className="fortune-said">书上说</p>
        <ul className="fortune-quotes">
          {block.quotes.map((item) => <Quote key={`${item.source.id}-${item.quote ?? item.lead}`} item={item} />)}
        </ul>
      </>
    )}
    {block.notes.map((note) => <p key={note} className="fortune-note">{note}</p>)}
  </article>
);

/**
 * @param {{ fortune: object, period: string, onSelectPeriod: (period: string) => void }} props
 *   fortune：buildHomeFortune 的结果；period：现在看的是哪一层；onSelectPeriod：在「几层一起看」里点了别的层
 */
export default function HomeZiweiReading({ fortune, period, onSelectPeriod }) {
  const blocks = Array.isArray(fortune?.blocks) ? fortune.blocks : [];
  const layers = Array.isArray(fortune?.layers) ? fortune.layers : [];
  const evidence = Array.isArray(fortune?.evidence) ? fortune.evidence.filter((item) => item?.value) : [];
  const rules = Array.isArray(fortune?.rules) ? fortune.rules : [];
  return (
    <div className="fortune-reading" data-testid="fortune-reading">
      {blocks.map((block) => <Block key={block.key} block={block} />)}
      {fortune.caveat && <p className="fortune-caveat">{fortune.caveat}</p>}

      {layers.length > 0 && (
        <section className="fortune-layers" aria-labelledby="fortune-layers-title" data-testid="fortune-layers">
          <h4 id="fortune-layers-title">几层一起看</h4>
          <p className="fortune-layers-hint">点流年、流月、流日、流时，看那一层书上怎么说。</p>
          <ul>
            {layers.map((layer) => {
              const target = PERIOD_OF_LAYER[layer.key];
              const body = (
                <>
                  <span className="fortune-layer-name">{layer.label}</span>
                  <b>{palaceLabel(layer.palaceName)}</b>
                  <Tone tone={layer.tone} label={layer.toneLabel} />
                </>
              );
              // 读屏时念成「流月，官禄宫，逢凶」，不把三段字连成一串。
              const spoken = `${layer.label}，${palaceLabel(layer.palaceName)}，${layer.toneLabel}`;
              return (
                <li key={layer.key} data-layer={layer.key}>
                  {target
                    ? <button type="button" aria-label={spoken} aria-pressed={period === target} onClick={() => onSelectPeriod(target)}>{body}</button>
                    : <div role="group" aria-label={spoken}>{body}</div>}
                </li>
              );
            })}
          </ul>
          {/* 流日、流时那两页上面已经引过这一句，这里不再重复。 */}
          {fortune.layersSource && !blocks.some((block) => block.fact) && (
            <p className="fortune-layers-source">
              书上说：「{fortune.layersSource.quote}」
              <SourceLink source={fortune.layersSource.source} />
            </p>
          )}
        </section>
      )}

      <details className="fortune-evidence">
        <summary>
          <span>为什么这样看</span>
          <span className="fortune-evidence-toggle" aria-hidden="true">⌄</span>
        </summary>
        <div className="fortune-evidence-body">
          <dl>
            {evidence.map((item) => (
              <div key={item.id ?? item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="fortune-evidence-note">吉凶只数本命盘上坐在这一宫的星和生年四化；这一层自己的四化、流曜列在上面，没有算进去。</p>
          {rules.length > 0 && (
            <div className="fortune-rules">
              <p className="fortune-rules-title">吉星、凶星照书上点的名</p>
              <ul>
                {rules.map((rule) => (
                  <li key={`${rule.source.id}-${rule.quote}`}>
                    <p><b>{rule.label}</b>{rule.text}</p>
                    <p className="fortune-quote-original">「{rule.quote}」</p>
                    <SourceLink source={rule.source} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {fortune.dayBoundaryNote && <p className="fortune-boundary-note">{fortune.dayBoundaryNote}</p>}
        </div>
      </details>
    </div>
  );
}
