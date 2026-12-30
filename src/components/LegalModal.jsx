import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';

export function LegalModal({ open, onClose, totalFeeds = 59 }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={20} color="var(--up)" />
            Künye, Kaynak Politikası ve Gizlilik
          </h2>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body" style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--ink)' }}>
          <p style={{ marginTop: 0 }}>
            <strong>NABIZ</strong>, Türkiye ve dünyadaki <strong>{totalFeeds}</strong> açık RSS/Atom haber
            kaynağını tek bir hızlı, reklamsız ve çok kaynaklı okuma arayüzünde derleyen bağımsız bir
            haber takip aracıdır.
          </p>

          <h4 style={{ margin: '16px 0 6px', fontSize: 13, color: 'var(--ink-strong)' }}>Telif ve Kaynak Politikası</h4>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Tüm başlık, görsel, özet ve bağlantıların tüm hakları orijinal yayıncı kuruluşlarına aittir.
            NABIZ her haberde kaynak adını, yayın zamanını ve doğrudan orijinal makale bağlantısını açıkça gösterir.
          </p>

          <h4 style={{ margin: '16px 0 6px', fontSize: 13, color: 'var(--ink-strong)' }}>Gizlilik (KVKK Dostu)</h4>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Hesap, çerezli reklam takibi veya üçüncü taraf izleyici kullanılmaz. Kaydedilen haberler,
            okuma geçmişi, takip/gizleme kelimeleri, özel RSS kaynakları ve “Bana Özel” puanlaması
            yalnızca kendi tarayıcınızda (<code>localStorage</code>) saklanır. Yalnızca gönüllü olarak
            açtığınız M4.5+ deprem Web Push aboneliği Cloudflare KV’de uç nokta bilgisiyle tutulur ve
            istediğiniz an tek tıkla silinebilir.
          </p>

          <h4 style={{ margin: '16px 0 6px', fontSize: 13, color: 'var(--ink-strong)' }}>Açık Veri Sağlayıcıları</h4>
          <ul style={{ margin: '4px 0 16px', paddingLeft: 18, color: 'var(--ink-secondary)' }}>
            <li>Deprem: AFAD (yedek: USGS)</li>
            <li>Piyasalar & Tarihsel Kur: Truncgil Finans, TCMB, Frankfurter (ECB), Kraken</li>
            <li>Hava Durumu: Open-Meteo · Namaz Vakitleri: Aladhan (Diyanet metodu)</li>
            <li>Resmi Tatiller: Nager.Date · Süper Lig: TheSportsDB</li>
          </ul>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <a
              href="/gizlilik.html"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            >
              Gizlilik Politikası <ExternalLink size={13} />
            </a>
            <a
              href="https://github.com/h716043/nabiz-haber/issues/new"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            >
              Hata Bildir / Öneri Yaz <ExternalLink size={13} />
            </a>
            <a
              href="https://github.com/h716043/nabiz-haber"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            >
              Kaynak Kodu (GitHub) <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
