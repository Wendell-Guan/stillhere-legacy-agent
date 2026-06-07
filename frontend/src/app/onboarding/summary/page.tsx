"use client";

import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronLeft,
  CreditCard,
  FileText,
  Folder,
  Home,
  Image as ImageIcon,
  Lock,
  Pencil,
  Phone,
  Plus,
  User,
} from "lucide-react";

function GoogleMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.61 20.08H42V20H24v8h11.3C33.65 32.66 29.22 36 24 36c-6.63 0-12-5.37-12-12s5.37-12 12-12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.34-.14-2.65-.39-3.92Z" />
      <path fill="#FF3D00" d="m6.31 14.69 6.57 4.82C14.66 15.11 18.96 12 24 12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 16.32 4 9.66 8.34 6.31 14.69Z" />
      <path fill="#4CAF50" d="M24 44c5.17 0 9.86-1.98 13.41-5.19l-6.19-5.24C29.21 35.09 26.72 36 24 36c-5.2 0-9.62-3.32-11.28-7.95l-6.52 5.02C9.51 39.56 16.23 44 24 44Z" />
      <path fill="#1976D2" d="M43.61 20.08H42V20H24v8h11.3a12.04 12.04 0 0 1-4.09 5.57l6.19 5.24C36.97 39.2 44 34 44 24c0-1.34-.14-2.65-.39-3.92Z" />
    </svg>
  );
}

export default function OnboardingSummaryPage() {
  const router = useRouter();

  return (
    <main className="summary-page">
      <section className="summary-phone" aria-label="Review summary">
        <header className="summary-top">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/property")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <h1 className="summary-title">Review Summary</h1>
          <p className="summary-subtitle">
            Here&apos;s what I&apos;ve captured so far.
            <br />
            You can edit anything now or finish later.
          </p>
        </header>

        <div className="summary-progress">
          <span className="summary-progress-label">Setup progress</span>
          <div className="summary-progress-track" aria-hidden="true">
            <div className="summary-progress-fill" style={{ width: "68%" }} />
          </div>
          <div className="summary-progress-pct">
            <strong>68%</strong>
            <span>almost there!</span>
          </div>
        </div>

        <div className="summary-grid">
          {/* 1. Important people */}
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>1. Important people</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>
            <div className="summary-contact">
              <span className="summary-avatar lg" aria-hidden="true">
                <User size={22} strokeWidth={2} />
              </span>
              <div>
                <p className="summary-contact-role">Primary emergency contact</p>
                <p className="summary-contact-name">Emma Chen, Sister</p>
                <p className="summary-contact-phone">+1 (206) 555-0189</p>
              </div>
            </div>
            <hr className="summary-divider" />
            <p className="summary-subhead">Family members</p>
            <ul className="summary-people">
              <li>
                <span className="summary-avatar" aria-hidden="true">
                  <User size={16} strokeWidth={2} />
                </span>
                <span className="summary-person-name">Lily Chen</span>
                <span className="summary-person-rel">Daughter</span>
              </li>
              <li>
                <span className="summary-avatar" aria-hidden="true">
                  <User size={16} strokeWidth={2} />
                </span>
                <span className="summary-person-name">Daniel Chen</span>
                <span className="summary-person-rel">Son</span>
              </li>
              <li>
                <span className="summary-avatar" aria-hidden="true">
                  <User size={16} strokeWidth={2} />
                </span>
                <span className="summary-person-name">Leo Chen</span>
                <span className="summary-person-rel">Nephew</span>
              </li>
            </ul>
          </article>

          {/* 2. Important documents & clues */}
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>2. Important documents & clues</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>
            <div className="summary-items">
              <span className="summary-item">
                <span className="summary-item-icon blue"><Folder size={18} strokeWidth={2} /></span>
                Blue folder in bedroom drawer
              </span>
              <span className="summary-item">
                <span className="summary-item-icon blue"><FileText size={18} strokeWidth={2} /></span>
                House papers
              </span>
              <span className="summary-item">
                <span className="summary-item-icon blue"><FileText size={18} strokeWidth={2} /></span>
                Insurance papers
              </span>
              <span className="summary-item">
                <span className="summary-item-icon blue"><ImageIcon size={18} strokeWidth={2} /></span>
                Family photo albums
              </span>
            </div>
          </article>

          {/* 3. Property */}
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>3. Property</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>
            <div className="summary-contact">
              <span className="summary-avatar lg" aria-hidden="true">
                <Home size={22} strokeWidth={2} />
              </span>
              <p className="summary-contact-name">Seattle home</p>
            </div>
            <dl className="summary-kv">
              <div><dt>Type:</dt><dd>Real Estate</dd></div>
              <div><dt>Address:</dt><dd className="link">Add later</dd></div>
              <div><dt>Documents:</dt><dd>Blue folder in bedroom drawer</dd></div>
            </dl>
          </article>

          {/* 4. Digital & crypto */}
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>4. Digital & crypto</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>
            <ul className="summary-digital">
              <li><GoogleMark /> Google account</li>
              <li><span className="brand-coinbase" aria-hidden="true">C</span> Coinbase</li>
              <li><span className="brand-metamask" aria-hidden="true">🦊</span> MetaMask</li>
            </ul>
            <div className="summary-note">
              <Lock size={15} strokeWidth={2} />
              Passwords and seed phrases are not stored here.
            </div>
          </article>

          {/* 5. Bills & subscriptions */}
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>5. Bills & subscriptions</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>
            <div className="summary-items">
              <span className="summary-item">
                <span className="summary-item-icon soft"><Phone size={17} strokeWidth={2} /></span>
                Phone bill
              </span>
              <span className="summary-item">
                <span className="summary-item-icon soft"><CreditCard size={17} strokeWidth={2} /></span>
                Storage unit
              </span>
              <button className="summary-additem" type="button">
                <Plus size={15} strokeWidth={2.4} />
                Add later
              </button>
            </div>
          </article>

          {/* 6. Personal wishes */}
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>6. Personal wishes</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>
            <div className="summary-items">
              <span className="summary-item">
                <span className="summary-item-icon soft"><ImageIcon size={17} strokeWidth={2} /></span>
                Photo albums for daughter
              </span>
              <span className="summary-item">
                <span className="summary-item-icon soft"><BookOpen size={17} strokeWidth={2} /></span>
                Family stories for Leo
              </span>
              <button className="summary-additem" type="button">
                <Plus size={15} strokeWidth={2.4} />
                Add later
              </button>
            </div>
          </article>
        </div>

        <div className="summary-foot">
          <div className="summary-foot-row">
            <button
              className="summary-foot-btn"
              onClick={() => router.push("/onboarding/success")}
              type="button"
            >
              <Pencil size={17} strokeWidth={2} />
              Edit later
            </button>
            <button className="summary-foot-btn" type="button">
              <Plus size={18} strokeWidth={2.2} />
              Add more
            </button>
          </div>
          <button
            className="summary-save"
            onClick={() => router.push("/onboarding/success")}
            type="button"
          >
            <span className="summary-save-icon" aria-hidden="true">
              <Check size={18} strokeWidth={3} />
            </span>
            Save & continue
          </button>
        </div>
      </section>
    </main>
  );
}
