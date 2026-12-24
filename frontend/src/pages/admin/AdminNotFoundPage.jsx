import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function AdminNotFoundPage() {
  return (
    <section className="adm-notfound" aria-labelledby="adm-404-title">
      <span className="adm-notfound-code">404 · ADMIN ROUTE</span>
      <h1 id="adm-404-title">Page not found</h1>
      <p>
        The admin URL you tried to open does not exist. Choose a section from the sidebar or return to the dashboard overview.
      </p>
      <Link to="/admin" className="adm-btn adm-btn-primary">
        <ArrowLeft size={15} /> Back to Admin Dashboard
      </Link>
    </section>
  );
}
