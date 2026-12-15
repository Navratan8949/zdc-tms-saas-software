export default function PublicLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-900 text-white selection:bg-blue-600 selection:text-white">
      {children}
    </div>
  );
}
