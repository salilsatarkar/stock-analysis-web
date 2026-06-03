import "./globals.css";
import AuthProvider from "./providers";

export const metadata = {
  title: "Stock Vault | Accountability Ledger",
  description: "Secure long-term equity analysis management execution tracker.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
