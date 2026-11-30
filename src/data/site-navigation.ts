export const siteRoutes = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/events", label: "Events" },
  { href: "/catering", label: "Catering" },
  { href: "/about", label: "About" },
  { href: "https://lilykitchenandcocktails.shop.securetree.com", label: "Gift Cards" },
  { href: "/contact", label: "Contact" },
] as const

const reserveCtaSections = new Set(["", "about", "catering", "events", "menu"])

export function externalLinkProps(href: string) {
  return /^https?:\/\//.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {}
}

export function topLevelSection(pathname: string) {
  return pathname.split("/")[1] ?? ""
}

export function topLevelPath(pathname: string) {
  const section = topLevelSection(pathname)
  return section ? `/${section}` : "/"
}

export function hasReserveCta(pathname: string) {
  return reserveCtaSections.has(topLevelSection(pathname))
}
