import React from 'react';

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
}

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(
  ({ href, prefetch: _prefetch, replace, scroll: _scroll, onClick, ...rest }, ref) => {
    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (onClick) onClick(e);
      if (
        e.defaultPrevented ||
        !replace ||
        e.button !== 0 ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.shiftKey ||
        rest.target === '_blank'
      ) {
        return;
      }
      e.preventDefault();
      window.location.replace(href);
    };

    return <a ref={ref} href={href} onClick={handleClick} {...rest} />;
  }
);

Link.displayName = 'Link';

export default Link;

