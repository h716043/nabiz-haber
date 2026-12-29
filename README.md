# NABIZ — Güncel, Flaş ve Son Dakika Haber Merkezi

Türkiye ve dünyadan 54 canlı RSS/Atom haber kaynağını tek bir editöryal arayüzde toplayan, çok kaynaklı haber kümeleme, okuyucu modu, canlı piyasa şeridi, anahtar kelime takibi ve özel RSS desteği sunan kapsamlı haber takip uygulaması.

## Öne Çıkan Özellikler

- **54 Canlı Haber Kaynağı (Çok Kaynaklı Akış):** TRT Haber, Anadolu Ajansı, BBC Türkçe, Euronews TR, DW Türkçe, NTV, Habertürk, Hürriyet, Milliyet, Sabah, Cumhuriyet, Sözcü, CNN Türk, BirGün, Karar, Diken, Independent TR, Bloomberg HT, Dünya Gazetesi, Webrazzi, ShiftDelete, DonanımHaber.
- **Akıllı Kümeleme & Tekilleştirme:** Aynı son dakika gelişmesini işleyen farklı kuruluşlar tek kartta kaynak rozetleriyle birleştirilir.
- **Flaş / Son Dakika Tespiti & Kayan Bant:** Son 25–45 dakikadaki sıcak gelişmeler ve son dakika etiketli haberler otomatik öne çıkar.
- **Canlı Piyasa Şeridi:** USD/TRY, EUR/TRY, GBP/TRY, Gram Altın, Çeyrek Altın, Ons Altın, Gümüş, BTC/USD ve ETH/USD.
- **3 Görünüm Modu:** Manşet (dergi ön sayfası + Dakika Dakika Akış), Kart Izgarası ve Sıkı Liste (Akış).
- **Okuyucu Modu (Tam Metin Getir):** Güvenli SSRF korumalı backend üzerinden temiz makale metni ve yazı boyutu ayarı.
- **Anahtar Kelime Takibi & Kaydedilenler:** Kelime bazlı vurgu, tarayıcı bildirimi, yer imi ve JSON dışa aktarma.
- **Özel RSS Ekleme & Yayın Sağlığı:** İstediğin RSS/Atom adresini doğrula ve ekle; tüm kaynakların gecikme ve durumunu izle.
- **Klavye Kısayolları:** `/` Ara, `J`/`K` Haberler arası gezin, `B` Kaydet, `R` Yenile, `Esc` Kapat.
- **Çift Çalışma Zamanı (Node Express & Cloudflare Workers):** Yerelde `npm start` ile Node/Express sunucusunda; yayında **Cloudflare Workers + Static Assets** üzerinde (`wrangler.jsonc`) sıfır KV/DB kurulumuyla çalışır.

## Yerel Geliştirme

```bash
npm install
npm run build
npm start
# http://localhost:3456
```

Testleri çalıştırmak için:

```bash
npm test
```

## Cloudflare Workers ile Yayınlama (`haber.yildizhanpos.com`)

Proje **Cloudflare Workers + Static Assets** mimarisiyle hazırlanmıştır (`wrangler.jsonc`). Free Plan'daki 50 alt istek (subrequest) sınırına takılmamak için 54 haber kaynağı 3 paralel kenar-önbellekli (Edge Cache, 60 sn) batch olarak çekilir (`flash`, `world-biz`, `tech-life` — her biri en fazla 19 istek).

### GitHub'dan Cloudflare Workers Builds Bağlantısı

1. Cloudflare Dashboard -> **Workers & Pages** -> **Create** -> **Import a repository**.
2. GitHub'dan **`h716043/nabiz-haber`** deposunu seçin.
3. Ayarlar:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - (Opsiyonel) **Root directory:** `/`
4. `wrangler.jsonc` içindeki `routes` tanımı sayesinde `haber.yildizhanpos.com` özel alan adı ve SSL sertifikası otomatik olarak bağlanır. (Alternatif olarak Worker **Settings -> Domains & Routes -> Add -> Custom Domain** bölümünden `haber.yildizhanpos.com` ekleyebilirsiniz.)
