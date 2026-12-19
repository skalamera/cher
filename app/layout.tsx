import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/bodoni-moda/latin-600-italic.css";
import "./style.css";
import LogoReveal from "./logo-reveal";
export const metadata = {
  title: "Cher • Personal stylist",
  description: "Your digital closet and personal stylist",
  icons: {
    icon: [
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: {
      url: "/apple-touch-icon.png",
      sizes: "180x180",
      type: "image/png",
    },
  },
  appleWebApp: { capable: true, title: "Cher" },
  manifest: "/manifest.webmanifest",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LogoReveal />
        <div id="cher-content">{children}</div>
      </body>
    </html>
  );
}
