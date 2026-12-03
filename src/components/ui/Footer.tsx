import React, { useState } from 'react';
import './Footer.css';
import { Link } from 'react-router-dom';

const COLUMNS = [
  {
    title: 'Policies',
    links: [
      { label: 'Terms & Conditions', to: '/terms' },
      { label: 'Privacy Policy', to: '/terms' },
      { label: 'Website Accessibility', to: '/terms' },
      { label: 'About Us', to: '/about' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Contact Us', to: '/contact' },
      { label: 'My Account', to: '/profile' },
      { label: 'Orders', to: '/order' },
      { label: 'Shipping', to: '/terms' },
    ],
  },
  {
    title: 'Shop',
    links: [
      { label: 'Shop All', to: '/search' },
      { label: 'Mobile', to: '/search?q=mobile' },
      { label: 'Laptop', to: '/search?q=laptop' },
      { label: 'Tablet', to: '/search?q=tablet' },
      { label: 'Watch', to: '/search?q=watch' },
    ],
  },
];

const FooterColumn: React.FC<{
  title: string;
  links: { label: string; to: string }[];
}> = ({ title, links }) => {
  const [open, setOpen] = useState(false);

  return (
    <details
      className="footer-menu"
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
    >
      <summary className="footer-menu__heading">
        <span>{title}</span>
      </summary>
      <ul className="footer-menu__list">
        {links.map((link) => (
          <li key={link.label}>
            <Link to={link.to}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </details>
  );
};

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer__container">
        {COLUMNS.map((column) => (
          <FooterColumn key={column.title} title={column.title} links={column.links} />
        ))}
      </div>
    </footer>
  );
};

export default Footer;
