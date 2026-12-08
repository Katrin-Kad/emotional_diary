const template = require('./advice.ru.json');

function customAdvice({ byEmotion, byTag }) {
  const groups = [[null, byEmotion], ...Object.entries(byTag)];
  return groups.flatMap(([tag, emotionLists]) => Object.entries(emotionLists).flatMap(([emotion, texts]) =>
    texts.flatMap((text, index) => {
      const trimmed = text.trim();
      return trimmed ? [{ id: `custom:${tag ?? 'no-tag'}:${emotion}:${index + 1}`, tag, emotion, text: trimmed }] : [];
    })
  ));
}

async function seedAdvice(session) {
  await session.run('CREATE CONSTRAINT advice_id_unique IF NOT EXISTS FOR (a:Advice) REQUIRE a.id IS UNIQUE');
  await session.run(
    `MATCH (t:Tag)-[r:RULE]->(em:Emotion)
     WHERE r.recommendation IS NOT NULL AND trim(r.recommendation) <> ''
     MERGE (a:Advice {id: 'legacy:tag:' + t.name + ':' + em.name})
     SET a.text = r.recommendation, a.enabled = true
     MERGE (a)-[:FOR_TAG]->(t)
     MERGE (a)-[:FOR_EMOTION]->(em)`
  );
  await session.run(
    `MATCH (em:Emotion)
     WHERE em.recommendation IS NOT NULL AND trim(em.recommendation) <> ''
     MERGE (a:Advice {id: 'legacy:emotion:' + em.name})
     SET a.text = em.recommendation, a.enabled = true
     MERGE (a)-[:FOR_EMOTION]->(em)`
  );
  // TODO(тексты): автор заполняет пустые значения в advice.ru.json.
  const rows = customAdvice(template);
  await session.run(
    `MATCH (a:Advice {source: 'custom'})
     WHERE NOT a.id IN $ids
     SET a.enabled = false`,
    { ids: rows.map(({ id }) => id) }
  );
  await session.run(
    `UNWIND $rows AS row
     MATCH (em:Emotion {name: row.emotion})
     OPTIONAL MATCH (t:Tag {name: row.tag})
     WITH row, em, t WHERE row.tag IS NULL OR t IS NOT NULL
     MERGE (a:Advice {id: row.id})
     SET a.text = row.text, a.source = 'custom', a.enabled = true
     MERGE (a)-[:FOR_EMOTION]->(em)
     FOREACH (_ IN CASE WHEN t IS NULL THEN [] ELSE [1] END | MERGE (a)-[:FOR_TAG]->(t))`,
    { rows }
  );
}

module.exports = { seedAdvice, customAdvice };
