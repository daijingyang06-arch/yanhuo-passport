import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Camera,
  Check,
  FileText,
  MessageCircle,
  PackageCheck,
  Scale,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { PassportSummary } from '../../shared/types';
import { listPassports } from '../api';
import { PassportCard, PassportHeroCard } from '../components/PassportCard';
import { EmptyState, ErrorState } from '../components/States';

const WHY_CARDS = [
  {
    number: '01',
    icon: Scale,
    title: '好成色，不该输在一句“有划痕”',
    copy: '把主观描述换成带时间戳的证据。诚实卖家不需要靠脸皮自证，也不会因为不会拍而被压价。',
  },
  {
    number: '02',
    icon: ScanLine,
    title: '不懂行，也能先看“没拍到什么”',
    copy: '不只看一个分数。瑕疵位置、覆盖范围、无法判断的部分、价格依据，都放在买家看得到的地方。',
  },
  {
    number: '03',
    icon: ShieldCheck,
    title: '信任要有下一次确认',
    copy: '付款前发起随机口令挑战，发货时封条，收货时开箱。不是“相信我”，是“有记录可对”。',
  },
];

const HOW_STEPS = [
  {
    icon: Camera,
    label: '拍',
    title: '7 个角度，录成一段证据',
    copy: 'AI 拍摄教练提示角度与光线，系统口令写入每段视频。不支持相册导入，也不允许剪辑。',
  },
  {
    icon: FileText,
    label: '看',
    title: '报告不只一个分数',
    copy: '只描述可见外观，功能由卖家自测并标注来源。没覆盖、看不清、无法判断，都写进报告。',
  },
  {
    icon: MessageCircle,
    label: '问',
    title: '付款前，先挑战一次',
    copy: '买家选项目，卖家按随机口令连续拍摄。序列号、瑕疵、配件，和原报告并排核对。',
  },
  {
    icon: PackageCheck,
    label: '封',
    title: '封条发货，开箱核对',
    copy: '封条编号、发货前记录、收货连续开箱。发现不一致，一键整理成可携带的证据包。',
  },
];

export function HomePage() {
  const [items, setItems] = useState<PassportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listPassports()
      .then((data) => {
        if (active) {
          setItems(data.items);
          setLoading(false);
        }
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : '护照列表加载失败');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const featured =
    items.find((item) => item.slug === 'demo-iphone13') ??
    items.find((item) => item.isDemo) ??
    items[0];

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow reveal-1">
            <span className="eyebrow-dot" />
            SECOND-HAND, FIRST-HAND TRUTH
          </p>
          <h1 className="reveal-2">
            把好成色，
            <br />
            <span className="hero-emphasis">说清楚。</span>
          </h1>
          <p className="hero-lede reveal-3">
            二手手机交易，不该是一场关于经验、运气和脸皮的博弈。
            验货护照把品相、价格与身份核验，变成一份可检查、可挑战、可带走的证据。
          </p>
          <div className="hero-actions reveal-4">
            <Link to="/new" className="btn btn-primary btn-lg">
              开始一次验货
              <ArrowRight size={19} />
            </Link>
            <Link to="/p/demo-iphone13" className="btn btn-ghost btn-lg">
              查看示例护照
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="hero-proof reveal-4">
            <span>
              <Check size={14} /> 7 个必拍角度
            </span>
            <span>
              <Check size={14} /> 1 条证据链
            </span>
            <span>
              <Check size={14} /> 0 次空口争论
            </span>
          </div>
        </div>

        <div className="hero-visual reveal-3">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="hero-note hero-note-top">
            <Sparkles size={15} />
            <span>AI 观察 + 卖家自测</span>
          </div>
          {featured ? (
            <PassportHeroCard
              passport={featured}
              href={featured.slug ? `/p/${featured.slug}` : '/p/demo-iphone13'}
            />
          ) : (
            <Link to="/p/demo-iphone13" className="hero-passport hero-passport-placeholder">
              <span className="eyebrow">PASSPORT PREVIEW</span>
              <h3>{loading ? '正在整理示例护照…' : '查看示例护照'}</h3>
              <p>一张护照，看懂品相、价格和还没被拍到的部分。</p>
              <span className="hero-passport-placeholder-link">
                打开示例 <ArrowRight size={16} />
              </span>
            </Link>
          )}
          <div className="hero-stamp" aria-hidden="true">
            <span>可核验</span>
            <strong>PASSPORT</strong>
          </div>
          <div className="hero-note hero-note-bottom">
            <BadgeCheck size={15} />
            <span>付款前 · 实时挑战</span>
          </div>
        </div>
      </section>

      <section className="home-marquee" aria-label="产品原则">
        <div className="marquee-inner">
          <span>PASSPORT, NOT PROMISES</span>
          <i />
          <span>证据先于结论</span>
          <i />
          <span>覆盖先于评分</span>
          <i />
          <span>挑战先于付款</span>
          <i />
          <span>开箱接住信任</span>
          <i />
          <span>PASSPORT, NOT PROMISES</span>
          <i />
          <span>证据先于结论</span>
        </div>
      </section>

      <section className="home-section why-section" id="why">
        <div className="section-heading">
          <div>
            <p className="eyebrow">WHY PASSPORT</p>
            <h2>
              二手交易最贵的，
              <br />
              往往不是手机本身。
            </h2>
          </div>
          <p className="section-lede">
            是来回解释、反复砍价、退货扯皮，以及一个新手面对满屏“99 新”时不知道该信谁。
            我们想把这些问题，变成可以检查的清单。
          </p>
        </div>
        <div className="why-grid">
          {WHY_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <article className="why-card" key={card.number}>
                <div className="why-card-top">
                  <span className="why-number">{card.number}</span>
                  <span className="why-icon">
                    <Icon size={22} />
                  </span>
                </div>
                <h3>{card.title}</h3>
                <p>{card.copy}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="home-section how-section" id="how">
        <div className="section-heading section-heading-compact">
          <div>
            <p className="eyebrow">HOW IT WORKS</p>
            <h2>一笔交易，两次确认。</h2>
          </div>
          <p className="section-lede">
            从卖家按下录制，到买家完成开箱。护照不替代交易平台，只在最需要证据的地方加一层确认。
          </p>
        </div>
        <ol className="how-list">
          {HOW_STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li className="how-step" key={step.label}>
                <div className="how-step-head">
                  <span className="how-step-index">0{index + 1}</span>
                  <span className="how-step-icon">
                    <Icon size={23} />
                  </span>
                </div>
                <span className="how-step-label">{step.label}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="pilot-band">
        <div className="pilot-band-mark">
          <span>支持机型</span>
          <strong>iPhone · 小米 · Redmi</strong>
        </div>
        <p>
          当前支持 8 个机型。每个机型都有独立的价格样本，拍摄、功能自测和证据记录用同一套标准。
          不是“什么都能验”，而是先让二手手机这件事真正可信。
        </p>
        <Link to="/new" className="btn btn-outline btn-sm">
          验一台手机
          <ArrowRight size={16} />
        </Link>
      </section>

      <section className="home-section recent-section" id="passports">
        <div className="section-heading section-heading-compact">
          <div>
            <p className="eyebrow">RECENT PASSPORTS</p>
            <h2>最近生成的护照</h2>
          </div>
          <Link to="/new" className="text-link">
            新建一份
            <ArrowUpRight size={16} />
          </Link>
        </div>
        {error ? (
          <ErrorState message={error} />
        ) : loading ? (
          <div className="passport-grid passport-grid-skeleton">
            {[0, 1].map((item) => (
              <div className="passport-card passport-skeleton" key={item}>
                <div className="skeleton-cover" />
                <div className="skeleton-lines">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState title="还没有护照" message="从一台手机开始，生成第一份可验证的验货记录。">
            <Link to="/new" className="btn btn-primary btn-sm">
              开始验货
            </Link>
          </EmptyState>
        ) : (
          <div className="passport-grid">
            {items.slice(0, 6).map((passport) => (
              <PassportCard key={passport.id} passport={passport} />
            ))}
          </div>
        )}
      </section>

      <section className="home-cta">
        <div>
          <p className="eyebrow">START WITH EVIDENCE</p>
          <h2>
            让下一次交接，
            <br />
            有据可查。
          </h2>
        </div>
        <div className="home-cta-side">
          <p>
            不需要先成为专家。按顺序拍完 7 段，确认功能与配件，
            你会得到一份能发给买家的护照，以及一个可以继续挑战的起点。
          </p>
          <Link to="/new" className="btn btn-primary btn-lg">
            生成我的第一份护照
            <ArrowRight size={19} />
          </Link>
        </div>
      </section>
    </div>
  );
}
