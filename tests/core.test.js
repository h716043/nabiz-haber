import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeedXml, decodeEntities } from '../server/rssParser.js';
import { normalizeTr, clusterArticles, computeFlashMeta, deduplicateArticles } from '../server/aggregator.js';
import { isPrivateIp, sanitizeHttpUrl, validateExternalUrl } from '../server/security.js';
import { extractArticleFromHtml } from '../server/reader.js';
import { extractTrendingTopics, deduplicateArticles as deduplicateCore } from '../shared/newsCore.js';
import { analyzeNoise } from '../shared/noiseFilter.js';
import { extractLiveAlerts } from '../shared/alerts.js';
import { INTL_FEEDS } from '../server/feeds.js';
import { APP_VERSION, APP_VERSION_CODE } from '../shared/version.js';
import { TR_PROVINCES, getCityUtilityLinks } from '../shared/cities.js';
import { findGlossaryTerms } from '../shared/glossary.js';
import { findMatchingFactCheck } from '../shared/factCheck.js';
import { PODCAST_FEEDS, YOUTUBE_CHANNELS } from '../shared/media.js';

test('decodeEntities decodes hex, decimal, and named entities including Turkish chars', () => {
  assert.equal(decodeEntities('18:26:06 &#x2B;0300'), '18:26:06 +0300');
  assert.equal(decodeEntities('İstanbul&#x27;da &ouml;nemli geli&scedil;me'), "İstanbul'da önemli gelişme");
  assert.equal(decodeEntities('Fiyat &ldquo;100&rdquo; &amp; 200'), 'Fiyat “100” & 200');
});

test('parseFeedXml parses TRT/AA/Sozcu style image tags and encoded pubDate', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
    <channel>
      <title>Test Ajansı</title>
      <item>
        <title><![CDATA[Son Dakika: Merkez Bankası faiz kararını açıkladı]]></title>
        <link>https://example.com/haber/1</link>
        <description><![CDATA[<p>Ekonomi gündeminde önemli karar.</p>]]></description>
        <imageUrl>https://cdn.example.com/pic1.jpg</imageUrl>
        <pubDate>Tue, 29 Dec 2026 18:26:06 &#x2B;0300</pubDate>
      </item>
      <item>
        <title>AA Örnek Haber Başlığı</title>
        <link>https://example.com/haber/2</link>
        <description>Açıklama metni.</description>
        <image>https://cdn.example.com/pic2.jpg</image>
        <pubDate>Tue, 29 Dec 2026 19:00:00 +0300</pubDate>
      </item>
    </channel>
  </rss>`;

  const parsed = parseFeedXml(xml, { source: 'Test', category: 'ekonomi', isFlashFeed: true });
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].image, 'https://cdn.example.com/pic1.jpg');
  assert.equal(parsed.items[1].image, 'https://cdn.example.com/pic2.jpg');
  assert.equal(parsed.items[0].hasRealDate, true);
  assert.equal(parsed.items[0].publishedIso, '2026-12-29T15:26:06.000Z');
  assert.equal(parsed.items[0].summary, 'Ekonomi gündeminde önemli karar.');
});

test('parseFeedXml supports Atom feeds, Milliyet atom:link + spaced Z dates, and drops unsafe links', () => {
  const atom = `<?xml version="1.0" encoding="utf-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <title>Atom Feed</title>
    <entry>
      <title>Güvenli Haber</title>
      <link rel="alternate" href="https://example.org/post/1"/>
      <summary>Özet bilgi.</summary>
      <updated>2026-12-29T18:00:00Z</updated>
    </entry>
    <entry>
      <title>Zararlı Bağlantı</title>
      <link href="javascript:alert(1)"/>
    </entry>
  </feed>`;
  const parsed = parseFeedXml(atom, { source: 'AtomTest' });
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].link, 'https://example.org/post/1');

  const milliyet = `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
    <item>
      <guid isPermaLink="false">7833618</guid>
      <title><![CDATA[Yapay Zeka Oturumu]]></title>
      <description><![CDATA[<img src="https://image.milimaj.com/pic.jpg"/><p>İlk paragraf özeti.</p><section class="insert">Önerilen haber gürültüsü</section>]]></description>
      <pubDate>Tue, 29 Dec 2026 19:47:57  Z</pubDate>
      <atom:link href="https://www.milliyet.com.tr/dunya/yapay-zeka-7833618"/>
    </item>
  </channel></rss>`;
  const parsedM = parseFeedXml(milliyet, { source: 'Milliyet' });
  assert.equal(parsedM.items.length, 1);
  assert.equal(parsedM.items[0].link, 'https://www.milliyet.com.tr/dunya/yapay-zeka-7833618');
  assert.equal(parsedM.items[0].image, 'https://image.milimaj.com/pic.jpg');
  assert.equal(parsedM.items[0].summary, 'İlk paragraf özeti.');
  assert.equal(parsedM.items[0].publishedIso, '2026-12-29T19:47:57.000Z');
});

test('normalizeTr folds Turkish characters reliably for search', () => {
  assert.equal(normalizeTr('İSTANBUL’da Şiddetli Yağış ve Fırtına!'), 'istanbul da siddetli yagis ve firtina');
  assert.equal(normalizeTr('Özel Güvenlik Çalışması'), 'ozel guvenlik calismasi');
});

test('deduplicateArticles preserves specific category and best image', () => {
  const items = [
    {
      id: '1',
      title: 'Faiz kararı belli oldu',
      summary: '',
      link: 'https://example.com/faiz?utm=1',
      image: '',
      source: 'TRT Haber',
      category: 'sondakika',
      isFlashFeed: true,
      publishedAt: 1000,
    },
    {
      id: '2',
      title: 'Faiz kararı belli oldu',
      summary: 'Merkez Bankası politika faizini sabit tuttu.',
      link: 'https://example.com/faiz',
      image: 'https://cdn.example.com/faiz.jpg',
      source: 'TRT Haber',
      category: 'ekonomi',
      isFlashFeed: false,
      publishedAt: 1000,
    },
  ];
  const deduped = deduplicateArticles(items);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].category, 'ekonomi');
  assert.equal(deduped[0].image, 'https://cdn.example.com/faiz.jpg');
  assert.equal(deduped[0].isFlashFeed, true);
  assert.ok(deduped[0].categories.includes('sondakika'));
  assert.ok(deduped[0].categories.includes('ekonomi'));
});

test('clusterArticles groups same breaking story from multiple outlets', () => {
  const now = Date.now();
  const base = [
    {
      id: 'a',
      title: 'Merkez Bankası politika faizini yüzde 45 seviyesinde sabit tuttu',
      summary: 'Detaylı haber özeti burada yer alıyor ve oldukça uzun bir metin.',
      link: 'https://a.example/1',
      image: 'https://cdn.a.example/1.jpg',
      source: 'TRT Haber',
      short: 'TRT',
      sourceColor: '#B91C1C',
      sourceGroup: 'ajans',
      category: 'ekonomi',
      publishedAt: now - 10_000,
      publishedIso: new Date(now - 10_000).toISOString(),
      isFlash: true,
      flashReason: 'flash_feed',
    },
    {
      id: 'b',
      title: 'Merkez Bankası politika faizini yüzde 45 olarak sabit bıraktı',
      summary: 'Kısa özet.',
      link: 'https://b.example/2',
      image: '',
      source: 'BBC Türkçe',
      short: 'BBC',
      sourceColor: '#991B1B',
      sourceGroup: 'uluslararasi',
      category: 'ekonomi',
      publishedAt: now - 5_000,
      publishedIso: new Date(now - 5_000).toISOString(),
      isFlash: false,
      flashReason: null,
    },
    {
      id: 'c',
      title: 'Beşiktaş derbi hazırlıklarını Ümraniye tesislerinde sürdürdü',
      summary: 'Antrenman tamamlandı.',
      link: 'https://c.example/3',
      image: '',
      source: 'Habertürk',
      short: 'HT',
      sourceColor: '#DC2626',
      sourceGroup: 'anaakim',
      category: 'spor',
      publishedAt: now - 20_000,
      publishedIso: new Date(now - 20_000).toISOString(),
      isFlash: false,
      flashReason: null,
    },
  ];
  const clustered = clusterArticles(base);
  assert.equal(clustered.length, 2);
  const econ = clustered.find((x) => x.category === 'ekonomi');
  assert.equal(econ.clusterSize, 2);
  assert.equal(econ.related[0].source, 'BBC Türkçe');
  assert.equal(econ.image, 'https://cdn.a.example/1.jpg');
});

test('computeFlashMeta identifies breaking keywords and recent items', () => {
  const now = Date.now();
  assert.equal(
    computeFlashMeta({ title: 'Son Dakika: İstanbul için kritik uyarı', publishedAt: now - 10 * 60_000, hasRealDate: true }, now).isFlash,
    true
  );
  assert.equal(
    computeFlashMeta({ title: 'Normal kültür sanat etkinliği', publishedAt: now - 120 * 60_000, hasRealDate: true }, now).isFlash,
    false
  );
});

test('security helpers block private IPs and non-http schemes', async () => {
  assert.equal(isPrivateIp('127.0.0.1'), true);
  assert.equal(isPrivateIp('10.0.0.5'), true);
  assert.equal(isPrivateIp('169.254.169.254'), true);
  assert.equal(isPrivateIp('192.168.1.10'), true);
  assert.equal(isPrivateIp('::1'), true);
  assert.equal(isPrivateIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateIp('8.8.8.8'), false);
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpUrl('http://example.com/a'), 'http://example.com/a');
  await assert.rejects(() => validateExternalUrl('http://127.0.0.1:8080/admin'));
  await assert.rejects(() => validateExternalUrl('http://localhost/secret'));
});

test('extractArticleFromHtml pulls clean structured blocks and skips scripts/ads', () => {
  const html = `<!doctype html><html><head>
    <meta property="og:title" content="Örnek Haber Başlığı"/>
    <meta property="og:image" content="/img/hero.jpg"/>
  </head><body>
    <script>alert("xss")</script>
    <article>
      <h1>Örnek Haber Başlığı</h1>
      <div class="article-body">
        <p>Bu makale Türkiye ekonomisindeki son gelişmeleri, merkez bankası kararlarını ve piyasa beklentilerini detaylı bir biçimde ele almaktadır.</p>
        <h2>Uzman Görüşleri</h2>
        <p>Analistler enflasyon görünümündeki iyileşmenin önümüzdeki çeyreklerde kademeli olarak süreceğini ve yatırımcıların dikkatle takip ettiğini ifade ediyor.</p>
        <p>Ayrıca küresel piyasalardaki faiz indirim beklentilerinin gelişmekte olan ülke para birimlerine ve emtia fiyatlarına etkisi de yakından izleniyor.</p>
        <p>© 2026 Tüm hakları saklıdır.</p>
      </div>
    </article>
  </body></html>`;
  const result = extractArticleFromHtml(html, 'https://example.com/haber');
  assert.equal(result.title, 'Örnek Haber Başlığı');
  assert.equal(result.image, 'https://example.com/img/hero.jpg');
  assert.equal(result.extractedOk, true);
  assert.equal(result.blocks.length, 4);
  assert.equal(result.blocks[1].type, 'h2');
});

test('extractTrendingTopics extracts top repeated meaningful topics', () => {
  const sample = [
    { title: 'Merkez Bankası faiz kararını açıkladı' },
    { title: 'Ekonomistlerden faiz değerlendirmesi geldi' },
    { title: 'Piyasalar faiz sonrası hareketlendi' },
    { title: 'Süper Lig derbisinde faiz değil futbol konuşuldu' },
    { title: 'Hava durumu uyarısı verildi' },
  ];
  const trends = extractTrendingTopics(sample, 5);
  assert.ok(trends.length >= 1);
  assert.equal(trends[0].term.toLocaleLowerCase('tr-TR'), 'faiz');
  assert.equal(trends[0].count, 4);
});

test('analyzeNoise flags official notices, SEO greetings, and clickbait while keeping real news', () => {
  assert.equal(analyzeNoise({ title: 'FETHİYE BELEDİYE BAŞKANLIĞI', summary: '' }).type, 'ilan');
  assert.equal(analyzeNoise({ title: 'İZMİR 1. ASLİYE TİCARET MAHKEMESİ', summary: '' }).type, 'ilan');
  assert.equal(analyzeNoise({ title: 'Dualı ve dini yeni yıl mesajları 2027' }).type, 'seo');
  assert.equal(analyzeNoise({ title: 'Şok karar belli oldu! İşte o isim...' }).type, 'clickbait');
  assert.equal(analyzeNoise({ title: 'Merkez Bankası faiz kararını açıkladı' }).isNoise, false);
});

test('extractLiveAlerts detects fuel hikes/discounts and MGM color warnings', () => {
  const now = Date.now();
  const sample = [
    { id: '1', title: 'Motorine zam geliyor: Litresine 1,50 TL artış', source: 'AA', link: 'https://example.com/1', publishedAt: now - 1000 },
    { id: '2', title: 'Benzin fiyatlarında indirim bekleniyor', source: 'NTV', link: 'https://example.com/2', publishedAt: now - 2000 },
    { id: '3', title: 'Meteoroloji 12 il için sarı kod uyarısı yayınladı', source: 'TRT', link: 'https://example.com/3', publishedAt: now - 3000 },
    { id: '4', title: 'Süper Lig derbi tarihi açıklandı', source: 'HT', link: 'https://example.com/4', publishedAt: now - 4000 },
  ];
  const res = extractLiveAlerts(sample, now);
  assert.equal(res.fuel.length, 2);
  assert.equal(res.fuel[0].direction, 'up');
  assert.equal(res.fuel[1].direction, 'down');
  assert.equal(res.weather.length, 1);
  assert.equal(res.weather[0].level, 'yellow');
  assert.ok(INTL_FEEDS.length >= 6);
  assert.equal(APP_VERSION, '1.0.6');
  assert.equal(APP_VERSION_CODE, 7);
});

test('media feeds and same-source updated headline deduplication work', () => {
  assert.equal(YOUTUBE_CHANNELS.length, 5);
  assert.ok(PODCAST_FEEDS.length >= 4);
  const deduped = deduplicateCore([
    { id: '1', source: 'AA', title: 'Faiz kararı açıklandı', link: 'https://a.example/1', summary: '', image: '', category: 'ekonomi', publishedAt: 1000 },
    { id: '2', source: 'AA', title: 'Son Dakika Faiz kararı açıklandı güncellendi', link: 'https://a.example/2', summary: 'Detaylı özet metni burada yer alıyor ve çok uzun.', image: 'https://img.example/1.jpg', category: 'ekonomi', publishedAt: 2000 },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].image, 'https://img.example/1.jpg');
});

test('81 Turkish provinces, glossary lookup, and fact-check matcher work properly', () => {
  assert.equal(TR_PROVINCES.length, 81);
  assert.ok(TR_PROVINCES.some((c) => c.id === 'istanbul' && c.plate === '34'));
  assert.ok(getCityUtilityLinks('ankara').pharmacyUrl.includes('ankara'));

  const terms = findGlossaryTerms('TCMB ve PPK bugün faiz kararını açıkladı, TÜİK verileri bekleniyor.');
  assert.ok(terms.some((t) => t.term === 'TCMB'));
  assert.ok(terms.some((t) => t.term === 'PPK'));
  assert.ok(terms.some((t) => t.term === 'TÜİK'));

  const match = findMatchingFactCheck(
    { title: 'Sosyal medyada asgari ücret zammı iddiası gündem oldu' },
    [{ id: 'fc1', title: 'Asgari ücret zammı iddiası doğru mu?', source: 'Teyit.org', link: 'https://teyit.org/1' }]
  );
  assert.equal(match?.source, 'Teyit.org');
});
