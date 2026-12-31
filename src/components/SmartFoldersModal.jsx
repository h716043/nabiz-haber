import React, { useState } from 'react';
import { FolderPlus, Plus, Trash2, X } from 'lucide-react';

export function SmartFoldersModal({ open, onClose, folders = [], onSaveFolders }) {
  const [name, setName] = useState('');
  const [terms, setTerms] = useState('');
  const [category, setCategory] = useState('');

  if (!open) return null;

  const handleAdd = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    const keywords = terms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!cleanName || keywords.length === 0) return;
    const next = [
      ...folders,
      { id: `sf_${Date.now()}`, name: cleanName.slice(0, 24), keywords: keywords.slice(0, 10), category },
    ];
    onSaveFolders(next);
    setName('');
    setTerms('');
    setCategory('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <FolderPlus size={20} color="var(--accent-navy)" />
              Kendi Sekmeni Yap (Akıllı Klasörler)
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Kelime ve kategori kurallarıyla üst menüde sabitlenen özel sekmeler oluştur
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
            <input
              type="text"
              className="text-input"
              placeholder="Sekme adı (örn: Savunma, Yapay Zeka, Ege Deprem)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="text"
              className="text-input"
              placeholder="Kelimeler, virgülle ayır (örn: iha, siha, aselsan, baykar)"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              required
            />
            <div className="form-row" style={{ marginBottom: 0 }}>
              <select className="filter-select" style={{ height: 38, flex: 1 }} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Tüm kategoriler</option>
                <option value="gundem">Gündem</option>
                <option value="ekonomi">Ekonomi</option>
                <option value="dunya">Dünya</option>
                <option value="teknoloji">Teknoloji</option>
                <option value="spor">Spor</option>
                <option value="saglik">Sağlık</option>
                <option value="kultur">Kültür</option>
              </select>
              <button type="submit" className="btn-primary" style={{ height: 38 }}>
                <Plus size={14} /> Sekme Ekle
              </button>
            </div>
          </form>

          {folders.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              Henüz özel sekme yok. Eklediğin her akıllı klasör üst kategori çubuğunda otomatik görünür.
            </p>
          ) : (
            <div className="related-list">
              {folders.map((f) => (
                <div key={f.id} className="related-item">
                  <div>
                    <strong style={{ fontSize: 13.5, color: 'var(--ink-strong)' }}>{f.name}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                      {f.keywords.join(', ')}{f.category ? ` · ${f.category}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn square"
                    style={{ width: 28, height: 28 }}
                    onClick={() => onSaveFolders(folders.filter((x) => x.id !== f.id))}
                    aria-label="Klasörü sil"
                  >
                    <Trash2 size={13} color="var(--down)" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
