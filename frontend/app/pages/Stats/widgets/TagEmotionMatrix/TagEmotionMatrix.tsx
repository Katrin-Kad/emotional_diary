import { useState, type CSSProperties } from 'react';
import { Card } from '../../../../components/ui';
import type { StatsMatrix } from '../../../../shared/api/stats/statsApi';
import { EMOTIONS, getEmotion, type Emotion } from '../../../../shared/helpers/emotions';
import { capitalize, emotionGradient, entryWord, orderedStatsTags } from '../statsDisplay';
import shared from '../Stats.module.css';
import { circleDiameter } from './circleDiameter';
import styles from './TagEmotionMatrix.module.css';

interface Pair { tag: string; emotion: Emotion }

function circleSize(count: number, max: number) {
  return {
    '--circle-desktop': circleDiameter(count, max, 34) + 'px',
    '--circle-mobile': circleDiameter(count, max, 26) + 'px',
  } as CSSProperties;
}

export default function TagEmotionMatrix({ matrix }: { matrix: StatsMatrix }) {
  const [picked, setPicked] = useState<Pair>();
  const tags = orderedStatsTags(Object.keys(matrix.totals)).filter((tag) => matrix.totals[tag] > 0);
  const columns = EMOTIONS.filter(({ id }) => tags.some((tag) => matrix.counts[tag][id] > 0));
  const initialTag = tags.find((tag) => columns.some(({ id }) => matrix.counts[tag][id] === matrix.max));
  const initialEmotion = initialTag && columns.find(({ id }) => matrix.counts[initialTag][id] === matrix.max);
  const initial = initialTag && initialEmotion ? { tag: initialTag, emotion: initialEmotion.id } : undefined;
  const current = picked && tags.includes(picked.tag) && columns.some(({ id }) => id === picked.emotion) ? picked : initial;
  const legend = [...new Set([1, Math.ceil(matrix.max / 2), matrix.max])];

  return (
    <Card className={shared.card} role="region" aria-label="Тег × эмоция">
      <div>
        <h2 className={shared.title}>Тег × эмоция</h2>
        {!!matrix.max && <p className={shared.muted}>Чем больше круг, тем чаще сочетание. Нажми на круг.</p>}
      </div>
      {matrix.max ? (
        <>
          <table className={styles.matrix}>
            <thead>
              <tr>
                <th scope="col" className={styles.tagHeading} aria-label="Тег" />
                {columns.map(({ id, label }) => (
                  <th scope="col" key={id} aria-label={label} title={label}>
                    <span className={styles.emotionHeader} style={{ backgroundImage: emotionGradient(id) }} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tags.map((tag) => (
                <tr key={tag}>
                  <th scope="row">{capitalize(tag)}</th>
                  {columns.map(({ id, label }) => {
                    const value = matrix.counts[tag][id];
                    const active = current?.tag === tag && current.emotion === id;
                    return (
                      <td key={id}>
                        <button type="button" className={styles.cell} aria-label={capitalize(tag) + ' + ' + label.toLowerCase()}
                          aria-pressed={active} onClick={() => setPicked({ tag, emotion: id })}>
                          <span className={styles.circle} style={{
                            ...circleSize(value, matrix.max),
                            backgroundImage: value > 0 ? emotionGradient(id) : undefined,
                          }} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {current && (
            <p className={styles.detail} aria-live="polite">
              <strong>{capitalize(current.tag)} + {getEmotion(current.emotion).label.toLowerCase()}</strong>{': '}
              {matrix.counts[current.tag][current.emotion]} {entryWord(matrix.counts[current.tag][current.emotion])}
              {' из '}{matrix.totals[current.tag]}
            </p>
          )}
          <ul className={styles.legend} aria-label="Размеры кругов">
            {legend.map((value) => (
              <li key={value}><span className={styles.circle} style={circleSize(value, matrix.max)} />
                {value} {entryWord(value)}
              </li>
            ))}
          </ul>
        </>
      ) : <p className={shared.muted}>Пока нет сочетаний за этот период.</p>}
    </Card>
  );
}
