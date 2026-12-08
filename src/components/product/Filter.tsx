import React, { useState, useEffect, useRef } from 'react';
import useFocusTrap from '../../hooks/useFocusTrap';
import './Filter.css';

const AVAILABILITY = [
  { value: 'in', label: 'In stock' },
  { value: 'out', label: 'Out of stock' },
];

const EMPTY_FILTERS = {
  categories: [],
  brands: [],
  priceRange: null,
  availability: [],
};

const Check = ({ checked, onChange, label }) => (
  <label className="facet-check">
    <input type="checkbox" checked={checked} onChange={onChange} />
    <span className="facet-check__box" aria-hidden="true" />
    <span className="facet-check__label">{label}</span>
  </label>
);

const Filters = ({
  title = 'Shop All',
  filters,
  onChange,
  resultCount,
  maxPrice,
  minPrice,
  categories = [],
  brands = [],
  sort,
}) => {
  const [openPanel, setOpenPanel] = useState<string | null>('sort');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');

  const drawerRef = useRef<HTMLDivElement>(null);

  useFocusTrap(drawerRef, drawerOpen);

  const current = { ...EMPTY_FILTERS, ...(filters || {}) };

  useEffect(() => {
    if (current.priceRange) {
      setPriceMin(String(current.priceRange[0]));
      setPriceMax(String(current.priceRange[1]));
    } else {
      setPriceMin('');
      setPriceMax('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.priceRange?.[0], current.priceRange?.[1]]);

  // lock body scroll while drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // close on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const activeCount =
    current.categories.length +
    current.brands.length +
    current.availability.length +
    (current.priceRange ? 1 : 0);

  const toggleValue = (key: 'categories' | 'brands' | 'availability', value: string) => {
    const list: string[] = current[key] || [];
    const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    onChange({ ...current, [key]: next });
  };

  const applyPrice = () => {
    if (priceMin === '' && priceMax === '') {
      onChange({ ...current, priceRange: null });
      return;
    }
    const min = priceMin === '' ? minPrice || 0 : Number(priceMin);
    const max = priceMax === '' ? maxPrice || 999999 : Number(priceMax);
    if (Number.isNaN(min) || Number.isNaN(max)) return;
    onChange({ ...current, priceRange: [min, max] });
  };

  const clearPrice = () => {
    setPriceMin('');
    setPriceMax('');
    onChange({ ...current, priceRange: null });
  };

  const clearAll = () => {
    setPriceMin('');
    setPriceMax('');
    onChange({ ...EMPTY_FILTERS });
  };

  const renderPanel = (id: string, label: string, content: React.ReactNode) => (
    <details
      key={id}
      className={`facet ${openPanel === id ? 'is-open' : ''}`}
      open={openPanel === id}
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open) setOpenPanel(id);
        else setOpenPanel((prev) => (prev === id ? null : prev));
      }}
    >
      <summary className="facet__summary">
        <span className="facet__label">{label}</span>
        <span className="facet__caret" aria-hidden="true" />
      </summary>
      <div className="facet__panel">{content}</div>
    </details>
  );

  const categoryPanel = (
    <div className="facet__list facet__list--scroll">
      {categories.map((cat) => (
        <Check
          key={cat}
          label={cat}
          checked={current.categories.includes(cat)}
          onChange={() => toggleValue('categories', cat)}
        />
      ))}
    </div>
  );

  const brandPanel = (
    <div className="facet__list facet__list--scroll">
      {brands.map((brand) => (
        <Check
          key={brand}
          label={brand}
          checked={current.brands.includes(brand)}
          onChange={() => toggleValue('brands', brand)}
        />
      ))}
    </div>
  );

  const pricePanel = (
    <div className="facet-price">
      <div className="facet-price__inputs">
        <label className="facet-price__field">
          <span>$</span>
          <input
            type="number"
            min="0"
            placeholder={String(minPrice || 0)}
            value={priceMin}
            onChange={(e) => setPriceMin(e.target.value)}
            onBlur={applyPrice}
            onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
            aria-label="Low price"
          />
        </label>
        <span className="facet-price__dash">–</span>
        <label className="facet-price__field">
          <span>$</span>
          <input
            type="number"
            min="0"
            placeholder={maxPrice ? String(maxPrice) : 'Max'}
            value={priceMax}
            onChange={(e) => setPriceMax(e.target.value)}
            onBlur={applyPrice}
            onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
            aria-label="High price"
          />
        </label>
      </div>
      <div className="facet-price__foot">
        <p className="facet-price__hint">
          {maxPrice ? `The highest price is $${maxPrice}` : 'Enter a price range'}
        </p>
        <button type="button" className="facet__clear" onClick={clearPrice}>
          Clear
        </button>
      </div>
    </div>
  );

  const availabilityPanel = (
    <div className="facet__list">
      {AVAILABILITY.map((opt) => (
        <Check
          key={opt.value}
          label={opt.label}
          checked={current.availability.includes(opt.value)}
          onChange={() => toggleValue('availability', opt.value)}
        />
      ))}
    </div>
  );

  const panels = (
    <>
      {renderPanel('sort', 'Sort', sort)}
      {categories.length > 0 && renderPanel('category', 'Category', categoryPanel)}
      {brands.length > 0 && renderPanel('brand', 'Brand', brandPanel)}
      {renderPanel('availability', 'Availability', availabilityPanel)}
      {renderPanel('price', 'Price', pricePanel)}
    </>
  );

  return (
    <div className="facets-block">
      {/* VIVET-style 44px collection sub-bar */}
      <div className="facets-toggle">
        <p className="facets-toggle__title">{title}</p>
        <button type="button" className="facets-toggle__button" onClick={() => setDrawerOpen(true)}>
          Filter
          {activeCount > 0 && <span className="facets-toggle__count">({activeCount})</span>}
        </button>
      </div>

      {/* 480px slide-over filter drawer */}
      {drawerOpen && (
        <div className="facets-drawer" role="dialog" aria-modal="true" aria-label="Filter products">
          <div className="facets-drawer__overlay" onClick={() => setDrawerOpen(false)} />
          <div className="facets-drawer__dialog" ref={drawerRef}>
            <div className="facets-drawer__header">
              <p className="facets-drawer__title">
                Filter {activeCount > 0 && <span>({activeCount})</span>}
              </p>
              <button
                type="button"
                className="facets-drawer__close"
                onClick={() => setDrawerOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="facets-drawer__body">{panels}</div>

            <div className="facets-drawer__actions">
              <button type="button" className="facets-drawer__clear" onClick={clearAll}>
                Clear all
              </button>
              <button
                type="button"
                className="facets-drawer__see"
                onClick={() => setDrawerOpen(false)}
              >
                See {resultCount} items
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Filters;
