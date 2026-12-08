import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useCookies } from 'react-cookie';
import { useAuth } from '../../context/authContext';
import {
  useCartTotal,
  useCartItems,
  useRemoveFromCart,
  useUpdateCartQuantity,
} from '../../tanstack/cart.ts';
import { useProducts, useRecentlyViewedProducts } from '../../tanstack/products.ts';
import { useSearchProducts } from '../../tanstack/search.ts';
import { useBrandOptions } from '../../tanstack/filters.ts';
import { SUPABASE_STORAGE_URL } from '../../utils/supabaseStorage';
import useFocusTrap from '../../hooks/useFocusTrap';

import { FaChevronDown, FaBoxOpen, FaCog, FaSignOutAlt } from 'react-icons/fa';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { FiSearch, FiX, FiMinus, FiPlus, FiShoppingBag, FiUser } from 'react-icons/fi';

import logo from '../cart/assets/logo.png';
import NavbarBell from './NavbarBell';
import './Navbar.css';
import '../product/Filter.css';

const VISITOR_COOKIE_OPTIONS = {
  path: '/',
  maxAge: 365 * 24 * 60 * 60,
  sameSite: 'lax' as const,
  secure: window.location.protocol === 'https:',
};

const formatUsd = (amount) => {
  const value = Number(amount);
  if (Number.isNaN(value)) return '';
  return `$${value.toFixed(2)} USD`;
};

const NAV_LINKS = [
  { label: 'Shop All', to: '/search' },
  { label: 'Mobile', to: '/search?q=mobile' },
  { label: 'Laptop', to: '/search?q=laptop' },
  { label: 'Tablet', to: '/search?q=tablet' },
  { label: 'Watch', to: '/search?q=watch' },
];

const NAV_MORE = [
  { label: 'Earbuds', to: '/search?q=earbuds' },
  { label: 'Monitor', to: '/search?q=monitor' },
  { label: 'Keyboard', to: '/search?q=keyboard' },
  { label: 'Drones', to: '/search?q=drones' },
];

const ALL_MENU = [...NAV_LINKS, ...NAV_MORE];

// categories offered as radio choices in the Shop All filter panel
const FILTER_CATEGORIES = [
  'Mobile',
  'Phone',
  'Laptop',
  'MacBook',
  'Tablet',
  'Watch',
  'Earbuds',
  'Monitor',
  'Keyboard',
  'Drones',
  'Dslr',
  'Gaming console',
  'Gpu',
];

const Navbar = () => {
  const { user, visitor, trackProduct, logout } = useAuth();
  const [cookies, setCookie] = useCookies(['visitor_tracking']);

  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === '/';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [navHeight, setNavHeight] = useState(0);

  // navbar category hover → left-side filter popup (one panel for the whole
  // menu, so switching category never unmounts it)
  const [catPopup, setCatPopup] = useState<string | null>(null);
  const [catFacets, setCatFacets] = useState({ cat: '', brands: [], min: '', max: '', avail: [] });
  const catCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const catOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // brands for the category currently shown in the popup
  const activeBrandTerm = catFacets.cat ? catFacets.cat.toLowerCase() : '';
  const { data: apiBrands = [], isPending: brandsPending } = useBrandOptions(activeBrandTerm, {
    // 5,000 product rows are only worth fetching once the filter popup is open
    enabled: !!catPopup,
  });
  const brandOptions = apiBrands;

  // search modal data — all products grid + recently viewed + live results
  // "All" in the search modal only needs a handful of products
  const { data: allProducts = [] } = useProducts('Apple', { enabled: searchOpen, limit: 8 });
  // only the search modal shows these, so don't fetch them on every page
  const { data: recentProducts = [] } = useRecentlyViewedProducts(visitor?.product_ids, {
    enabled: searchOpen,
  });
  const { data: liveResults = [], status: liveStatus } = useSearchProducts(debouncedSearch, {
    limit: 8,
  });

  // cart drawer data
  const { data: cartItems = [], isLoading: cartLoading } = useCartItems(user?.id);
  const removeCartMutation = useRemoveFromCart();
  const updateQtyMutation = useUpdateCartQuantity();

  // The drawer shares one remove mutation, so track which row it is working on:
  // that row dims and locks until the request answers, and every other Remove
  // waits too, so the same item can't be deleted twice.
  const removingProductId = removeCartMutation.isPending
    ? ((removeCartMutation.variables as { productId?: string | number } | undefined)?.productId ??
      null)
    : null;

  const changeQty = (item, delta) => {
    const newQty = (item.quantity || 1) + delta;
    updateQtyMutation.mutate({
      userId: user.id,
      productId: item.product_id,
      quantity: newQty,
    });
  };

  const navRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const searchPanelRef = useRef(null);
  const searchInputRef = useRef(null);
  const cartDrawerRef = useRef<HTMLDivElement>(null);
  // true while a search submit is taking us to the results page
  const searchSubmittedRef = useRef(false);

  const { data: totalCart } = useCartTotal(user?.id);

  const cartSubtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.amount || item.products?.amount || 0) * (item.quantity || 1),
    0
  );

  // debounce live search inside the modal
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      const inSearchButton = searchRef.current && searchRef.current.contains(e.target);
      const inSearchPanel = searchPanelRef.current && searchPanelRef.current.contains(e.target);
      const isSearchToggle = e.target.closest?.(
        '.nav-action--search, .mobile-nav__search, .nav-search-panel'
      );
      if (!inSearchButton && !inSearchPanel && !isSearchToggle) {
        setSearchOpen(false);
      }
      // the header sits above the panel's scrim, so a click on Search / Bag /
      // the logo must dismiss the panel instead of leaving it open
      const inCatMenu = e.target.closest?.('.nav-menu');
      const inCatPanel = e.target.closest?.('.nav-filterpop');
      if (!inCatMenu && !inCatPanel) {
        closeCatPopup();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
    // closeCatPopup only touches refs and state setters, both stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the panel aligned under the header when it changes height or the
  // window is resized (the header is sticky on the home page)
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const measure = () => setNavHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Registered before the modal's own autofocus below, so the trap remembers what
  // was focused (the trigger) and can hand focus back when the modal closes.
  useFocusTrap(searchPanelRef, searchOpen, {
    // a submitted search navigates away, so don't hand focus back to the icon
    restoreFocus: () => !searchSubmittedRef.current,
  });
  useFocusTrap(cartDrawerRef, cartOpen);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  // close the search modal on Escape (the cart drawer has its own handler below)
  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  // lock body scroll while a full modal/drawer is open
  useEffect(() => {
    if (searchOpen || cartOpen || mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    if (cartOpen) document.body.classList.add('cart-open');
    else document.body.classList.remove('cart-open');

    return () => {
      document.body.style.overflow = '';
      document.body.classList.remove('cart-open');
    };
  }, [searchOpen, cartOpen, mobileMenuOpen]);

  // close cart drawer on Escape
  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setCartOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cartOpen]);

  // the notification drawer asks the bag to step aside when it opens
  useEffect(() => {
    const closeCart = () => setCartOpen(false);
    window.addEventListener('close-cart-drawer', closeCart);
    return () => window.removeEventListener('close-cart-drawer', closeCart);
  }, []);

  // clear both hover timers on unmount
  useEffect(() => {
    return () => {
      if (catCloseTimer.current) clearTimeout(catCloseTimer.current);
      if (catOpenTimer.current) clearTimeout(catOpenTimer.current);
    };
  }, []);

  const clearCatClose = () => {
    if (catCloseTimer.current) {
      clearTimeout(catCloseTimer.current);
      catCloseTimer.current = null;
    }
  };

  const clearCatOpen = () => {
    if (catOpenTimer.current) {
      clearTimeout(catOpenTimer.current);
      catOpenTimer.current = null;
    }
  };

  // show the panel for a category. Only the brand list is category-specific,
  // so price / availability the user already typed survive a category switch.
  const showCatPopup = (label: string) => {
    clearCatOpen();
    const nextCat = label === 'Shop All' ? '' : label;
    setCatPopup(label);
    setCatFacets((f) => (f.cat === nextCat ? f : { ...f, cat: nextCat, brands: [] }));
  };

  // hover opens after a short intent delay, so merely crossing the menu on the
  // way to Search does not flash a full-height panel + scrim over the page
  const openCatPopup = (label: string) => {
    clearCatClose();
    clearCatOpen();
    if (catPopup) {
      showCatPopup(label);
      return;
    }
    catOpenTimer.current = setTimeout(() => {
      catOpenTimer.current = null;
      showCatPopup(label);
    }, 120);
  };

  // moving between the navbar and the panel crosses a small gap: keep it open
  // long enough to make the trip
  const scheduleCatClose = () => {
    clearCatOpen();
    clearCatClose();
    catCloseTimer.current = setTimeout(() => {
      setCatPopup(null);
      catCloseTimer.current = null;
    }, 220);
  };

  const closeCatPopup = () => {
    clearCatOpen();
    clearCatClose();
    setCatPopup(null);
  };

  // the panel is a page-level overlay: close it when the route changes
  useEffect(() => {
    closeCatPopup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  // it only exists at desktop widths — close it when the mobile header takes over
  useEffect(() => {
    if (!catPopup) return;
    const onResize = () => {
      if (window.innerWidth <= 900) closeCatPopup();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catPopup]);

  // Escape closes it from anywhere, including from a price input inside it
  useEffect(() => {
    if (!catPopup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCatPopup();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catPopup]);

  const toggleCatFacet = (key, value) => {
    setCatFacets((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }));
  };

  const applyCatFilters = () => {
    const params = new URLSearchParams();
    if (catFacets.cat) params.set('q', catFacets.cat.toLowerCase());
    if (catFacets.brands.length) params.set('brand', catFacets.brands.join(','));
    if (catFacets.min !== '') params.set('min', catFacets.min);
    if (catFacets.max !== '') params.set('max', catFacets.max);
    if (catFacets.avail.length) params.set('avail', catFacets.avail.join(','));
    const qs = params.toString();
    closeCatPopup();
    navigate(qs ? `/search?${qs}` : '/search');
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen((prev) => !prev);
  };

  // Enter in the search box submits this form: close the modal, then go to results
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const value = search.trim();
    if (!value) return;
    searchSubmittedRef.current = true;
    setSearchOpen(false);
    setMobileMenuOpen(false);
    setDebouncedSearch('');
    navigate(`/search?q=${encodeURIComponent(value)}`);
  };

  const closeSearch = () => {
    setSearchOpen(false);
  };

  // always open the modal with an empty search box
  const openSearch = () => {
    searchSubmittedRef.current = false;
    setSearch('');
    setDebouncedSearch('');
    setSearchOpen(true);
  };

  const toggleSearch = () => {
    if (searchOpen) closeSearch();
    else openSearch();
  };

  const openCartDrawer = () => {
    if (location.pathname === '/cart') return;
    // Only one right-hand panel at a time — close the bell panel if it is open.
    window.dispatchEvent(new CustomEvent('close-notifications'));
    if (!user) {
      navigate('/login');
      return;
    }
    setSearchOpen(false);
    setMobileMenuOpen(false);
    setCartOpen(true);
  };

  const closeCartDrawer = () => {
    setCartOpen(false);
  };

  const openProduct = (product) => {
    trackProduct(product.id);
    closeSearch();
    navigate(`/product/${product.id}`);
  };

  const clearRecentlyViewed = () => {
    const existing = cookies['visitor_tracking'];
    if (!existing) return;
    setCookie('visitor_tracking', { ...existing, product_ids: [] }, VISITOR_COOKIE_OPTIONS);
  };

  const isTyping = search.trim().length > 0;
  // true while the 250ms debounce hasn't caught up — don't show stale results
  const isDebouncing = search.trim() !== debouncedSearch;

  const ProductCard = ({ product }) => (
    <button type="button" className="search-modal__card" onClick={() => openProduct(product)}>
      <span className="search-modal__card-img">
        <img
          src={`${SUPABASE_STORAGE_URL}productimages/${product.banner_url}`}
          alt={product.name}
          loading="lazy"
        />
      </span>
      <span className="search-modal__card-title">{product.name}</span>
      <span className="search-modal__card-price">{formatUsd(product.amount)}</span>
    </button>
  );

  // left-side filter popup — brand / price / availability (like the filter drawer).
  // Rendered once, outside the nav items, so choosing a category or moving
  // between nav items never unmounts it mid-edit.
  const renderCatFilters = () => (
    <div
      className="nav-filterpop"
      role="group"
      aria-label={`${catFacets.cat || 'All products'} filters`}
      style={{ top: navHeight || 56, height: `calc(100dvh - ${navHeight || 56}px)` }}
      onMouseEnter={clearCatClose}
      onMouseLeave={scheduleCatClose}
    >
      <div className="nav-filterpop__head">
        <p className="nav-filterpop__title">{catFacets.cat || 'Shop All'}</p>
        <button type="button" className="nav-filterpop__close" onClick={closeCatPopup}>
          Close
        </button>
      </div>

      <div className="nav-filterpop__body">
        <div className="nav-filterpop__group">
          <span className="nav-filterpop__label">Category</span>
          <div className="facet__list">
            {FILTER_CATEGORIES.map((c) => (
              <label className="facet-check" key={c}>
                <input
                  type="radio"
                  name="navfilter-category"
                  checked={catFacets.cat === c}
                  onChange={() =>
                    setCatFacets((f) => (f.cat === c ? f : { ...f, cat: c, brands: [] }))
                  }
                />
                <span className="facet-check__box" aria-hidden="true" />
                <span className="facet-check__label">{c}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="nav-filterpop__group">
          <span className="nav-filterpop__label">Brand</span>
          {brandsPending ? (
            <p className="nav-filterpop__hint">Loading brands…</p>
          ) : brandOptions.length === 0 ? (
            <p className="nav-filterpop__hint">No brands for this category</p>
          ) : (
            <div className="facet__list">
              {brandOptions.map((b) => (
                <label className="facet-check" key={b}>
                  <input
                    type="checkbox"
                    checked={catFacets.brands.includes(b)}
                    onChange={() => toggleCatFacet('brands', b)}
                  />
                  <span className="facet-check__box" aria-hidden="true" />
                  <span className="facet-check__label">{b}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="nav-filterpop__group">
          <span className="nav-filterpop__label">Price</span>
          <div className="facet-price__inputs">
            <label className="facet-price__field">
              <span>$</span>
              <input
                type="number"
                min="0"
                placeholder="Min"
                value={catFacets.min}
                onChange={(e) => setCatFacets((f) => ({ ...f, min: e.target.value }))}
                aria-label="Min price"
              />
            </label>
            <span className="facet-price__dash">–</span>
            <label className="facet-price__field">
              <span>$</span>
              <input
                type="number"
                min="0"
                placeholder="Max"
                value={catFacets.max}
                onChange={(e) => setCatFacets((f) => ({ ...f, max: e.target.value }))}
                aria-label="Max price"
              />
            </label>
          </div>
        </div>

        <div className="nav-filterpop__group">
          <span className="nav-filterpop__label">Availability</span>
          <div className="facet__list">
            {[
              { value: 'in', label: 'In stock' },
              { value: 'out', label: 'Out of stock' },
            ].map((opt) => (
              <label className="facet-check" key={opt.value}>
                <input
                  type="checkbox"
                  checked={catFacets.avail.includes(opt.value)}
                  onChange={() => toggleCatFacet('avail', opt.value)}
                />
                <span className="facet-check__box" aria-hidden="true" />
                <span className="facet-check__label">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="nav-filterpop__foot">
        <button
          type="button"
          className="nav-filterpop__clear"
          onClick={() => setCatFacets({ cat: '', brands: [], min: '', max: '', avail: [] })}
        >
          Clear all
        </button>
        <button type="button" className="nav-filterpop__apply" onClick={applyCatFilters}>
          Apply
        </button>
      </div>
    </div>
  );

  /* ── Minimal checkout header (logo + bag only) ── */
  if (location.pathname === '/checkout') {
    return (
      <header className="nav-checkout">
        <Link to="/" className="nav-checkout__logo" aria-label="Home">
          <img src={logo} alt="Home" />
        </Link>
        <Link to="/cart" className="nav-checkout__bag" aria-label="Cart">
          <FiShoppingBag size={20} />
        </Link>
      </header>
    );
  }

  return (
    <>
      <div
        ref={navRef}
        className={`navBar ${isHome ? 'navBar--overlay' : ''} ${catPopup ? 'navBar--catopen' : ''}`}
      >
        <div className="nav-inner">
          {/* LEFT — primary navigation */}
          <div className="nav-left">
            <nav className="nav-menu">
              {NAV_LINKS.map((item) => (
                <div
                  key={item.label}
                  className="nav-cat"
                  onMouseEnter={() => openCatPopup(item.label)}
                  onFocus={() => showCatPopup(item.label)}
                >
                  <NavLink
                    to={item.to}
                    className="nav-menu__link"
                    onClick={closeCatPopup}
                    aria-haspopup="true"
                    aria-expanded={catPopup === item.label}
                  >
                    {item.label}
                  </NavLink>
                </div>
              ))}
            </nav>
            {/* rendered inside the header so Tab reaches it from the menu */}
            {catPopup && renderCatFilters()}
          </div>

          {/* CENTER — logo */}
          <div className="nav-logo">
            <Link to="/">
              <img src={logo} alt="Home" />
            </Link>
          </div>

          {/* RIGHT — text actions */}
          <div className="nav-right">
            <div className="nav-search-wrap" ref={searchRef}>
              <button
                className="nav-action nav-action--search"
                onClick={toggleSearch}
                aria-label="Search"
              >
                <FiSearch className="nav-action__icon" />
                <span className="nav-action__text">Search</span>
              </button>
            </div>

            {user && <NavbarBell />}

            {user ? (
              <div className="profile-dropdown" ref={profileRef}>
                <button
                  className="nav-action profile-trigger"
                  onClick={() => setProfileOpen(!profileOpen)}
                >
                  <FiUser className="nav-action__icon" />
                  <span className="nav-action__text">Account</span>
                  <FaChevronDown className={`nav-menu__caret ${profileOpen ? 'rotate' : ''}`} />
                </button>

                {profileOpen && (
                  <div className="profile-menu">
                    <button
                      onClick={() => {
                        navigate('/order');
                        setProfileOpen(false);
                      }}
                    >
                      <FaBoxOpen />
                      Orders
                    </button>

                    <button
                      onClick={() => {
                        navigate('/settings');
                        setProfileOpen(false);
                      }}
                    >
                      <FaCog />
                      Settings
                    </button>

                    <button
                      className="logout-btn"
                      onClick={() => {
                        logout();
                        setProfileOpen(false);
                      }}
                    >
                      <FaSignOutAlt />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <NavLink to="/login" className="nav-action nav-action--account">
                <FiUser className="nav-action__icon" />
                <span className="nav-action__text">Account</span>
              </NavLink>
            )}

            <button
              type="button"
              className="nav-action nav-bag"
              onClick={openCartDrawer}
              aria-label="Bag"
            >
              <FiShoppingBag className="nav-action__icon" />
              <span className="nav-action__text">Bag</span>
              {totalCart > 0 && <span className="cart-bubble">{totalCart}</span>}
            </button>
          </div>
        </div>
      </div>

      {/* CATEGORY HOVER PANEL SCRIM (one instance, shared by every nav item) */}
      {catPopup && (
        <div className="nav-filterpop-overlay" onClick={closeCatPopup} aria-hidden="true" />
      )}

      {/* SEARCH MODAL (works on desktop + mobile) */}
      {searchOpen && (
        <div className="search-modal">
          <div className="search-modal__backdrop" onClick={closeSearch} />

          <div
            className="search-modal__dialog"
            ref={searchPanelRef}
            role="dialog"
            aria-modal="true"
          >
            <form className="search-modal__bar" role="search" onSubmit={handleSearch}>
              <FiSearch className="search-modal__icon" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search"
                aria-label="Search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button
                type="button"
                className="search-modal__close"
                onClick={closeSearch}
                aria-label="Close search"
              >
                <FiX size={18} />
              </button>
            </form>

            <div className="search-modal__body">
              {!isTyping && recentProducts.length > 0 && (
                <section className="search-modal__section">
                  <div className="search-modal__head">
                    <h4>Recently Viewed</h4>
                    <button
                      type="button"
                      className="search-modal__clear"
                      onClick={clearRecentlyViewed}
                    >
                      Clear
                    </button>
                  </div>
                  <div className="search-modal__grid">
                    {recentProducts.map((product) => (
                      <ProductCard key={`recent-${product.id}`} product={product} />
                    ))}
                  </div>
                </section>
              )}

              {!isTyping ? (
                <section className="search-modal__section">
                  <div className="search-modal__head">
                    <h4>All</h4>
                  </div>
                  <div className="search-modal__grid">
                    {allProducts.slice(0, 8).map((product) => (
                      <ProductCard key={`all-${product.id}`} product={product} />
                    ))}
                  </div>
                </section>
              ) : isDebouncing || liveStatus === 'pending' ? (
                <p className="search-modal__hint">Searching…</p>
              ) : liveResults.length > 0 ? (
                <section className="search-modal__section">
                  <div className="search-modal__head">
                    <h4>Results</h4>
                  </div>
                  <div className="search-modal__grid">
                    {liveResults.map((product) => (
                      <ProductCard key={`result-${product.id}`} product={product} />
                    ))}
                  </div>
                </section>
              ) : (
                <p className="search-modal__hint">No products found</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CART DRAWER (overlay on mobile/tablet, push panel on desktop) */}
      {cartOpen && (
        <>
          <div className="cart-drawer__backdrop" onClick={closeCartDrawer} aria-hidden="true" />
          <div
            className="cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Cart"
            ref={cartDrawerRef}
          >
            <div className="cart-drawer__bar">
              <span className="cart-drawer__title">
                Bag {totalCart > 0 && <span className="cart-drawer__count">{totalCart}</span>}
              </span>
              <button
                type="button"
                className="cart-drawer__close"
                onClick={closeCartDrawer}
                aria-label="Close cart"
              >
                <FiX size={16} />
              </button>
            </div>
            <div className="cart-drawer__body">
              {cartLoading ? (
                <div className="cart-drawer__skeleton">
                  <Skeleton height={72} />
                  <Skeleton height={72} />
                  <Skeleton height={72} />
                </div>
              ) : cartItems.length === 0 ? (
                <div className="cart-drawer__empty">
                  <p className="cart-drawer__hint">Your bag is empty</p>
                  <button type="button" className="cart-drawer__continue" onClick={closeCartDrawer}>
                    Continue shopping
                  </button>
                </div>
              ) : (
                <ul className="cart-drawer__list">
                  {cartItems.map((item) => {
                    const product: any = item.products || {};
                    const img = product.banner_url
                      ? `${SUPABASE_STORAGE_URL}productimages/${product.banner_url}`
                      : null;
                    return (
                      <li
                        key={item.id}
                        className={`cart-drawer__item${removingProductId === item.product_id ? ' is-removing' : ''}`}
                      >
                        <Link
                          className="cart-drawer__item-img"
                          to={`/product/${item.product_id}`}
                          onClick={closeCartDrawer}
                        >
                          {img ? (
                            <img
                              src={img}
                              alt={product.name || ''}
                              loading="lazy"
                              decoding="async"
                            />
                          ) : null}
                        </Link>

                        <div className="cart-drawer__item-info">
                          <Link
                            className="cart-drawer__item-name"
                            to={`/product/${item.product_id}`}
                            onClick={closeCartDrawer}
                          >
                            {product.name}
                          </Link>
                          <p className="cart-drawer__item-price">{formatUsd(item.amount)}</p>

                          <div className="cart-drawer__item-foot">
                            <div className="cart-drawer__qty">
                              <button
                                type="button"
                                onClick={() => changeQty(item, -1)}
                                aria-label="Decrease quantity"
                              >
                                <FiMinus size={12} />
                              </button>
                              <span key={item.quantity} className="cart-drawer__qty-num">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => changeQty(item, 1)}
                                aria-label="Increase quantity"
                              >
                                <FiPlus size={12} />
                              </button>
                            </div>

                            <button
                              type="button"
                              className="cart-drawer__remove"
                              disabled={!!removingProductId}
                              onClick={() =>
                                removeCartMutation.mutate({
                                  userId: user.id as any,
                                  productId: item.product_id as any,
                                })
                              }
                            >
                              {removingProductId === item.product_id ? 'Removing…' : 'Remove'}
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>{' '}
            {cartItems.length > 0 && (
              <div className="cart-drawer__foot">
                <div className="cart-drawer__subtotal">
                  <span>Estimated total</span>
                  <span key={cartSubtotal} className="cart-drawer__subtotal-value">
                    {formatUsd(cartSubtotal)}
                  </span>
                </div>
                <p className="cart-drawer__note">Taxes and shipping calculated at checkout.</p>
                <Link className="cart-drawer__checkout" to="/cart" onClick={closeCartDrawer}>
                  View cart &amp; checkout
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      {/* MOBILE BAR */}
      <nav>
        <div className={`mobile-nav ${isHome ? 'navBar--overlay' : ''}`}>
          <button className="mobile-nav__menu" onClick={toggleMobileMenu}>
            {mobileMenuOpen ? 'Close' : 'Menu'}
          </button>

          <div className="mobile-nav__logo">
            <Link to="/">
              <img src={logo} alt="logo" />
            </Link>
          </div>

          <div className="mobile-nav__actions">
            <button
              className="mobile-nav__search"
              aria-label="Search"
              onClick={() => {
                toggleSearch();
                if (mobileMenuOpen) toggleMobileMenu();
              }}
            >
              <FiSearch size={18} />
            </button>

            {user && <NavbarBell />}

            <button
              type="button"
              className="mobile-nav__bag"
              aria-label="Bag"
              onClick={openCartDrawer}
            >
              <span className="mobile-nav__bag-text">Bag</span>
              {totalCart > 0 && <span className="cart-bubble">{totalCart}</span>}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="mobile-overlay" onClick={() => setMobileMenuOpen(false)} />
        )}

        <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
          <div className="mobile-menu-content">
            <div className="mobile-menu-top">
              <span className="mobile-menu-title">Menu</span>
              <button className="mobile-close" onClick={toggleMobileMenu}>
                Close
              </button>
            </div>

            <nav className="mobile-menu__nav">
              {ALL_MENU.map((item) => (
                <NavLink key={item.label} to={item.to} onClick={toggleMobileMenu}>
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mobile-menuFooter">
              {user ? (
                <>
                  <Link to="/order" onClick={toggleMobileMenu}>
                    Orders
                  </Link>
                  <Link to="/settings" onClick={toggleMobileMenu}>
                    Settings
                  </Link>
                  <button
                    className="mobile-logout"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                      document.body.style.overflow = 'auto';
                    }}
                  >
                    <FaSignOutAlt />
                    Logout
                  </button>
                </>
              ) : (
                <div className="mobile-auth">
                  <NavLink to="/login" onClick={toggleMobileMenu}>
                    Login
                  </NavLink>
                  <NavLink to="/register" onClick={toggleMobileMenu}>
                    Register
                  </NavLink>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
