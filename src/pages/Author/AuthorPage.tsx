import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Code2,
  ExternalLink,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const AuthorPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Об авторах проекта — Денис Омельчук и Персаев Давид | RaritetBook.ru';
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="rb-container" style={{ paddingBottom: 44 }}>
      {/* Заголовок страницы */}
      <section style={{ paddingTop: 18, marginBottom: 18 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--gold-bright)',
            fontSize: '0.84rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            marginBottom: 8,
          }}
        >
          <MapPin size={14} /> Владикавказ, Россия · Авторы проекта
        </div>

        <h1
          style={{
            fontFamily: 'var(--font-heading)',
            fontSize: 'clamp(2rem, 3.8vw, 3rem)',
            lineHeight: 1.1,
            margin: '0 0 10px',
          }}
        >
          Создатели RaritetBook.ru
        </h1>

        <p style={{ color: 'var(--text-muted)', lineHeight: 1.65, margin: 0, maxWidth: 760 }}>
          Открытая цифровая библиотека редких дореволюционных изданий, старинных учебников, исторических хроник России и Кавказа и мировой классики — бесплатная, без рекламы и обязательной регистрации.
        </p>
      </section>

      {/* Два автора рядом: Основной автор Денис Омельчук + Соавтор Персаев Давид */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 18,
          alignItems: 'stretch',
        }}
      >
        {/* Основной автор — Денис Омельчук */}
        <article
          className="rb-panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            borderColor: 'rgba(212, 175, 106, 0.35)',
          }}
        >
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              className="rb-author-photo-frame"
              style={{ width: 132, height: 158, flexShrink: 0, margin: 0 }}
            >
              <img
                src="/assets/images/author-denis.webp"
                alt="Денис Омельчук — основной автор, основатель и разработчик RaritetBook.ru"
                className="rb-author-photo"
              />
            </div>

            <div style={{ flex: 1, minWidth: 180 }}>
              <div
                style={{
                  display: 'inline-block',
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'rgba(185, 149, 91, 0.16)',
                  border: '1px solid rgba(212, 175, 106, 0.45)',
                  color: 'var(--gold-bright)',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  marginBottom: 8,
                }}
              >
                Основной автор · Основатель
              </div>

              <h2
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: 'clamp(1.65rem, 2.5vw, 2.1rem)',
                  lineHeight: 1.12,
                  margin: '0 0 6px',
                }}
              >
                Денис Омельчук
              </h2>

              <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Автор идеи, архитектор и разработчик платформы
              </div>
            </div>
          </div>

          <p style={{ color: 'var(--text-muted)', lineHeight: 1.66, margin: 0, fontSize: '0.94rem' }}>
            Создатель и главный разработчик{' '}
            <strong style={{ color: 'var(--gold-bright)' }}>RaritetBook.ru</strong>. Спроектировал архитектуру библиотеки, скоростной офлайн-ридер, систему поиска по тысячам томов и открытый доступ к редким книгам с любого устройства.
          </p>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(185, 149, 91, 0.1)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.93rem',
              alignSelf: 'flex-start',
            }}
          >
            <Phone size={15} color="var(--gold-bright)" />
            <a href="tel:+79888764310" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
              +7 (988) 876-43-10
            </a>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <a
              href="https://wa.me/79888764310"
              target="_blank"
              rel="noopener noreferrer"
              className="rb-btn"
              style={{
                background: 'linear-gradient(180deg, #279b56 0%, #1d7e44 100%)',
                borderColor: '#37b86c',
                color: '#ffffff',
                fontWeight: 600,
              }}
            >
              <MessageCircle size={16} /> WhatsApp
            </a>

            <a
              href="https://t.me/omelden"
              target="_blank"
              rel="noopener noreferrer"
              className="rb-btn rb-btn--gold"
            >
              <Send size={15} /> @omelden
            </a>

            <a
              href="https://omelchukdenis.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="rb-btn"
            >
              <Globe size={16} /> Сайт <ExternalLink size={13} />
            </a>
          </div>
        </article>

        {/* Соавтор — Персаев Давид */}
        <article
          className="rb-panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              className="rb-author-photo-frame"
              style={{ width: 132, height: 158, flexShrink: 0, margin: 0 }}
            >
              <img
                src="/assets/images/author-david.jpg"
                alt="Персаев Давид — соавтор цифровой библиотеки RaritetBook.ru"
                className="rb-author-photo"
                style={{ objectPosition: 'center 25%' }}
              />
            </div>

            <div style={{ flex: 1, minWidth: 180 }}>
              <div
                style={{
                  display: 'inline-block',
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'rgba(185, 149, 91, 0.12)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--gold-bright)',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  marginBottom: 8,
                }}
              >
                Соавтор проекта
              </div>

              <h2
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: 'clamp(1.65rem, 2.5vw, 2.1rem)',
                  lineHeight: 1.12,
                  margin: '0 0 6px',
                }}
              >
                Персаев Давид
              </h2>

              <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Соавтор библиотеки и куратор развития проекта
              </div>
            </div>
          </div>

          <p style={{ color: 'var(--text-muted)', lineHeight: 1.66, margin: 0, fontSize: '0.94rem' }}>
            Соавтор открытой цифровой библиотеки{' '}
            <strong style={{ color: 'var(--gold-bright)' }}>RaritetBook.ru</strong>. Вместе с Денисом развивает проект с самого старта: участвует в формировании и проверке книжного фонда, тестировании удобства чтения на смартфонах и продвижении бесплатного доступа к редким изданиям.
          </p>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(185, 149, 91, 0.08)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.88rem',
              color: 'var(--text-muted)',
              alignSelf: 'flex-start',
            }}
          >
            <Sparkles size={15} color="var(--gold-bright)" />
            <span>Вклад: идеи, подбор литературы, тестирование и развитие</span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <Link to="/catalog" className="rb-btn rb-btn--gold">
              <BookOpen size={16} /> Открыть фонд (15 000 книг)
            </Link>
          </div>
        </article>
      </section>

      {/* Принципы и архитектура + Пресс-кит */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 18,
          marginTop: 18,
        }}
      >
        <div className="rb-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Code2 size={20} color="var(--gold-bright)" />
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', margin: 0 }}>
              Инженерный подход
            </h2>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', lineHeight: 1.62, margin: 0 }}>
            Платформа спроектирована по архитектуре Static-First + Object Storage и рассчитана на масштабирование фонда от 10 000 до 50 000 томов. Поиск выполняется в отдельном потоке (Web Worker) с поддержкой русской и осетинской орфографии («ӕ»), а открытые книги автоматически кэшируются в браузере для чтения офлайн.
          </p>
        </div>

        <div className="rb-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <ShieldCheck size={20} color="var(--gold-bright)" />
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', margin: 0 }}>
              Открытость и законность
            </h2>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', lineHeight: 1.62, margin: 0 }}>
            Все публикуемые тексты проходят проверку правового статуса в соответствии со статьями 1281 и 1282 Гражданского кодекса РФ (переход произведений и переводов в общественное достояние). В карточке каждого издания указываются библиографические сведения и источник.
          </p>
        </div>

        <div className="rb-panel">
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', margin: 0, marginBottom: 10 }}>
            Контакты и пресс-справка для СМИ
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6, margin: '0 0 12px' }}>
            <strong style={{ color: 'var(--text-main)' }}>Информационный повод:</strong> молодые авторы из Владикавказа Денис Омельчук и Персаев Давид создали бесплатную цифровую библиотеку из 15 000 старинных, научных и классических книг <em>RaritetBook.ru</em>, доступную читателям по всей России без рекламы и регистрации.
          </p>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div>
              • Телефон / WhatsApp:{' '}
              <a
                href="https://wa.me/79888764310"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--gold-bright)' }}
              >
                +7 (988) 876-43-10
              </a>
            </div>
            <div>
              • Telegram:{' '}
              <a
                href="https://t.me/omelden"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--gold-bright)' }}
              >
                @omelden
              </a>
            </div>
            <div>
              • Официальный сайт автора:{' '}
              <a
                href="https://omelchukdenis.ru"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--gold-bright)' }}
              >
                omelchukdenis.ru
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
