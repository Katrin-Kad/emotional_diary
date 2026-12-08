const assert = require('node:assert/strict');

async function checkGoodJar(t, fixture) {
  const { other, authenticated, create, confirm, setAdvice } = fixture;

  await t.test(
    'good jar saves once, orders by save time and only shares the owner’s rated memories',
    async () => {
      // Повторное сохранение не дублирует запись, а цитата открывается владельцу после оценки совета.
      await authenticated('get', '/entries/good').expect(200, { count: 0, quote: null });
      setAdvice([
        { id: 'memory-advice', text: 'Synthetic sad advice', emotion: 'грусть', tag: null },
      ]);
      const latestText = 'Synthetic recent moment';
      const olderText = 'Synthetic older moment';
      const {
        body: { id: older },
      } = await create({ text: olderText }).expect(201);
      const {
        body: { id: latest },
      } = await create({ text: latestText }).expect(201);
      const save = (id, account) => authenticated('post', `/entries/${id}/good`, account);

      await save(older).expect(404);
      await confirm(older, { confirm: 'own', emotion: 'нейтральный' }).expect(200);
      await confirm(latest, { confirm: 'own', emotion: 'грусть' }).expect(200);
      const memoryUrl = `/entries/${latest}/good-memory`;
      await authenticated('get', memoryUrl).expect(404);
      await authenticated('post', '/advice/memory-advice/open')
        .send({ entryId: latest })
        .expect(200);
      await authenticated('get', memoryUrl).expect(404);
      await authenticated('post', '/advice/memory-advice/rate')
        .send({ entryId: latest, rating: 'down' })
        .expect(200);

      await authenticated('get', memoryUrl).expect(200, { quote: null });
      await save(latest, other.id).expect(404);
      await Promise.all([
        save(latest).expect(200, { savedGood: true }),
        save(latest).expect(200, { savedGood: true }),
      ]);
      await authenticated('get', '/entries/good').expect(200, { count: 1, quote: latestText });
      await authenticated('get', memoryUrl).expect(200, { quote: latestText });
      await authenticated('get', memoryUrl, other.id).expect(404);
      await authenticated('get', '/entries/good', other.id).expect(200, {
        count: 0,
        quote: null,
      });

      await save(older).expect(200, { savedGood: true });
      await save(latest).expect(200, { savedGood: true });
      await authenticated('get', '/entries/good').expect(200, { count: 2, quote: olderText });
      assert.equal(
        (await authenticated('get', `/entries/${older}`).expect(200)).body.savedGood,
        true,
      );
      assert.ok(
        [olderText, latestText].includes(
          (await authenticated('get', memoryUrl).expect(200)).body.quote,
        ),
      );

      await authenticated('delete', `/entries/${older}`).expect(200);
      await authenticated('get', '/entries/good').expect(200, { count: 1, quote: latestText });
    },
  );
}

module.exports = checkGoodJar;
