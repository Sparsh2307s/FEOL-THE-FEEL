import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { ArrowRight, ArrowUpRight, ShoppingBag, Menu, X, Plus, Minus, Instagram, Mail, Sparkles } from 'lucide-react';
import './styles.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const products = [
  { id:'noir', name:'FEOL NOIR', family:'WOODY · AMBER', notes:'Black amber, cedarwood, smoked vanilla', price:2499, size:'50 ML', image:'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=85', tag:'BESTSELLER' },
  { id:'blush', name:'FEOL BLUSH', family:'FLORAL · MUSK', notes:'Rose petals, white musk, warm sandalwood', price:2299, size:'50 ML', image:'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1000&q=85', tag:'NEW ARRIVAL' },
  { id:'azure', name:'FEOL AZURE', family:'FRESH · AQUATIC', notes:'Bergamot, sea salt, driftwood', price:2199, size:'50 ML', image:'https://images.unsplash.com/photo-1595425970377-c9703cf48b6d?auto=format&fit=crop&w=1000&q=85', tag:'' },
  { id:'oud', name:'FEOL OUD', family:'OUD · SPICE', notes:'Oud wood, saffron, dark rose', price:2999, size:'50 ML', image:'https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1000&q=85', tag:'LIMITED' }
];

function App() {
  const [page,setPage] = useState('home');
  const [cart,setCart] = useState({});
  const [cartOpen,setCartOpen] = useState(false);
  const [mobileOpen,setMobileOpen] = useState(false);
  const [selected,setSelected] = useState(products[0]);
  const [email,setEmail] = useState('');
  const [phone,setPhone] = useState('');
  const [customerName,setCustomerName] = useState('');
  const [addressLine,setAddressLine] = useState('');
  const [addressCity,setAddressCity] = useState('');
  const [addressState,setAddressState] = useState('');
  const [otp,setOtp] = useState('');
  const [authMessage,setAuthMessage] = useState('');
  const [authStep,setAuthStep] = useState('phone');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [deliveryPin,setDeliveryPin] = useState('');
  const [shippingQuote,setShippingQuote] = useState(null);
  const [quoteBusy,setQuoteBusy] = useState(false);
  const count = Object.values(cart).reduce((a,b)=>a+b,0);
  const total = useMemo(()=>products.reduce((sum,p)=>sum+p.price*(cart[p.id]||0),0),[cart]);
  const add = (id)=>setCart(old=>({...old,[id]:(old[id]||0)+1}));
  const change = (id,delta)=>setCart(old=>{const next={...old,[id]:Math.max(0,(old[id]||0)+delta)}; if(!next[id]) delete next[id]; return next;});
  const navigate = (next)=>{setPage(next);setMobileOpen(false);setCartOpen(false);window.scrollTo({top:0,behavior:'smooth'});};
  const sendOtp = async (e)=>{e.preventDefault(); if(!supabase){setAuthMessage('Connect Supabase in your environment settings to enable live OTP.');return;} setBusy(true); const {error}=await supabase.auth.signInWithOtp({phone}); setBusy(false); setAuthMessage(error?.message||'OTP sent. Check your phone.'); if(!error)setAuthStep('otp');};
  const verifyOtp = async (e)=>{e.preventDefault(); if(!supabase)return;setBusy(true);const {error}=await supabase.auth.verifyOtp({phone,token:otp,type:'sms'});setBusy(false);setAuthMessage(error?.message||'You are signed in.');};
  const checkShipping = async (e)=>{e.preventDefault();setNotice('');setShippingQuote(null);if(!/^\d{6}$/.test(deliveryPin)){setNotice('Enter a valid 6-digit delivery PIN code.');return;}const api=import.meta.env.VITE_FEOL_API_URL;if(!api){setNotice('Shipping rate service is not connected yet.');return;}setQuoteBusy(true);try{const response=await fetch(api.replace(/\/$/,'')+'/api/shipping/quote',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({delivery_postcode:deliveryPin,cod:false,declared_value:total})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not calculate delivery.');if(!data.serviceable)throw new Error(data.error||'Delivery is not available for this PIN code.');setShippingQuote(data.selected);setNotice('Live Shiprocket rates loaded for this PIN code.');}catch(error){setNotice(error.message||'Unable to calculate delivery.');}finally{setQuoteBusy(false);}};
  const checkout = async ()=>{
    setNotice('');
    if(!supabase){setNotice('Account service is not configured. Supabase must be connected before checkout.');return;}
    const api=import.meta.env.VITE_FEOL_API_URL;
    if(!api){setNotice('Payment service is not connected. Configure VITE_FEOL_API_URL after deploying the FEOL API.');return;}
    if(!customerName.trim()||!/^\\+?[0-9]{10,15}$/.test(phone.replace(/[\\s-]/g,''))||!addressLine.trim()||!addressCity.trim()||!addressState.trim()||!/^\\d{6}$/.test(deliveryPin)){
      setNotice('Complete your name, phone, street address, city, state and 6-digit PIN code before checkout.');return;
    }
    setBusy(true);
    try{
      const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
      if(sessionError)throw sessionError;
      const accessToken=sessionData.session?.access_token;
      if(!accessToken){setNotice('Please sign in from ACCOUNT before placing your order.');return;}
      const items=products.filter(p=>cart[p.id]>0).map(p=>({product_id:p.id,quantity:cart[p.id]}));
      const response=await fetch(api.replace(/\\/$/, '')+'/api/payments/create-order',{
        method:'POST',
        headers:{'content-type':'application/json',authorization:'Bearer '+accessToken},
        body:JSON.stringify({customer_name:customerName.trim(),phone:phone.replace(/[\\s-]/g,''),email:email.trim(),address:{line1:addressLine.trim(),city:addressCity.trim(),state:addressState.trim(),postal_code:deliveryPin,country:'India'},items})
      });
      const order=await response.json();
      if(!response.ok)throw new Error(order.error||'Unable to create your order.');
      if(!window.Razorpay){
        await new Promise((resolve,reject)=>{
          const script=document.createElement('script');
          script.src='https://checkout.razorpay.com/v1/checkout.js';
          script.onload=resolve;
          script.onerror=()=>reject(new Error('Unable to load secure payment checkout.'));
          document.body.appendChild(script);
        });
      }
      const payment=new window.Razorpay({
        key:order.key_id,amount:order.amount,currency:order.currency||'INR',
        name:'FEOL',description:'FEOL fragrance order',order_id:order.razorpay_order_id,
        prefill:{name:customerName,email,contact:phone},theme:{color:'#806747'},
        handler:async result=>{
          try{
            const verified=await fetch(api.replace(/\\/$/, '')+'/api/payments/verify',{
              method:'POST',
              headers:{'content-type':'application/json',authorization:'Bearer '+accessToken},
              body:JSON.stringify({order_id:order.order_id,razorpay_order_id:result.razorpay_order_id,razorpay_payment_id:result.razorpay_payment_id,razorpay_signature:result.razorpay_signature})
            });
            const confirmation=await verified.json();
            if(!verified.ok)throw new Error(confirmation.error||'Payment verification failed.');
            setCart({});setShippingQuote(null);setNotice('Payment successful. Your FEOL order '+order.order_id+' is confirmed.');setCartOpen(false);setPage('home');
          }catch(error){setNotice('Payment received but confirmation needs support: '+error.message);}
        },
        modal:{ondismiss:()=>setNotice('Payment was not completed. Your bag is still saved.')}
      });
      payment.on('payment.failed',event=>setNotice(event.error?.description||'Payment failed. Please try again.'));
      payment.open();
    }catch(error){setNotice(error.message||'Checkout could not be completed.');}
    finally{setBusy(false);}
  };
  const nav = <>{[['home','HOME'],['shop','SHOP'],['story','OUR STORY'],['journal','JOURNAL'],['contact','CONTACT']].map(([id,label])=><button key={id} className={page===id?'nav-link active':'nav-link'} onClick={()=>navigate(id)}>{label}</button>)}</>;
  return <div className="app-shell">
    <div className="announcement">A NEW SIGNATURE, WAITING TO BE DISCOVERED <span>✳</span> COMPLIMENTARY SHIPPING ABOVE ₹2,999</div>
    <header className="header">
      <button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)} aria-label="Toggle menu">{mobileOpen?<X/>:<Menu/>}</button>
      <button className="wordmark" onClick={()=>navigate('home')}>FEOL<span>®</span></button>
      <nav className="desktop-nav">{nav}</nav>
      <div className="header-actions"><button className="nav-link account-link" onClick={()=>navigate('account')}>ACCOUNT</button><button className="bag-button" onClick={()=>setCartOpen(true)}><ShoppingBag size={17}/> BAG <span>{count}</span></button></div>
    </header>
    {mobileOpen&&<div className="mobile-nav">{nav}<button className="nav-link" onClick={()=>navigate('account')}>ACCOUNT</button></div>}
    <main>
      {page==='home'&&<><section className="hero"><div className="hero-image"></div><div className="hero-overlay"></div><div className="hero-content"><p className="eyebrow light">THE ART OF BEING REMEMBERED</p><h1>A signature<br/><em>in every note.</em></h1><p className="hero-copy">Fragrance is more than a scent. It is the feeling that stays long after you leave.</p><button className="button button-light" onClick={()=>navigate('shop')}>DISCOVER THE COLLECTION <ArrowUpRight size={16}/></button></div><div className="hero-index">01 / 04</div><div className="hero-side">EAU DE PARFUM · MADE TO BE FELT</div></section>
        <section className="intro section-pad"><div><p className="eyebrow">SCENT IS PERSONAL</p><h2>Wear what words<br/><em>cannot express.</em></h2></div><div className="intro-copy"><p>Composed with intention. Remembered without effort. FEOL creates modern fragrances for people who leave a little of themselves behind.</p><button className="text-link" onClick={()=>navigate('story')}>THE FEOL POINT OF VIEW <ArrowRight size={16}/></button></div></section>
        <ProductSection add={add} onView={(p)=>{setSelected(p);navigate('product');}}/>
        <section className="campaign"><img src="https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=1800&q=85"/><div className="campaign-copy"><p className="eyebrow light">A STUDY IN CONTRAST</p><h2>Quietly bold.<br/><em>Unmistakably you.</em></h2><button className="button button-light" onClick={()=>navigate('shop')}>FIND YOUR SCENT <ArrowUpRight size={16}/></button></div></section>
        <Newsletter/></>}
      {page==='shop'&&<><PageIntro eyebrow="THE FEOL COLLECTION" title={<>Find your<br/><em>signature.</em></>} copy="Four expressions. Different moods. One unmistakable point of view."/><ProductSection add={add} onView={(p)=>{setSelected(p);navigate('product');}}/></>}
      {page==='product'&&<section className="product-detail section-pad"><div className="detail-image"><img src={selected.image}/></div><div className="detail-copy"><p className="eyebrow">{selected.family}</p><h1>{selected.name}</h1><p>{selected.notes}</p><div className="detail-price">₹{selected.price.toLocaleString('en-IN')} <small>· {selected.size}</small></div><p className="muted">An expressive eau de parfum designed to evolve beautifully on skin.</p><button className="button button-dark full" onClick={()=>{add(selected.id);setCartOpen(true);}}>ADD TO BAG <ShoppingBag size={16}/></button><div className="detail-meta"><span>LONG-LASTING FORMULA</span><span>CRAFTED WITH CARE</span><span>SECURE CHECKOUT</span></div><button className="text-link" onClick={()=>navigate('shop')}>← BACK TO COLLECTION</button></div></section>}
      {page==='story'&&<><PageIntro eyebrow="OUR PHILOSOPHY" title={<>Made to leave<br/><em>a feeling.</em></>} copy="FEOL is an exploration of identity through scent — considered compositions, confident character, and details that stay with you."/><section className="story-grid section-pad"><img src="https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1100&q=85"/><div><p className="eyebrow">THE FEOL STANDARD</p><h2>Less noise.<br/><em>More meaning.</em></h2><p>We believe the best fragrance does not announce itself. It draws people closer. Each FEOL composition is imagined as a personal ritual — a small, deliberate act of self-expression.</p></div></section></>}
      {page==='journal'&&<><PageIntro eyebrow="NOTES FROM FEOL" title={<>The scent<br/><em>edit.</em></>} copy="Thoughts on fragrance, rituals, and the art of making an impression."/><section className="journal-grid section-pad">{[['The language of notes','A fragrance is a story told in layers. Discover how top, heart, and base notes work together.','photo-1596462502278-27bfdc403348'],['Finding your signature','The most memorable scent is the one that feels like it was always yours.','photo-1541643600914-78b084683601'],['A ritual, not a routine','Make getting ready a moment that belongs entirely to you.','photo-1608571423902-eed4a5ad8108']].map(([t,c,img])=><article className="journal-card" key={t}><img src={'https://images.unsplash.com/'+img+'?auto=format&fit=crop&w=900&q=80'}/><p className="eyebrow">THE FEOL JOURNAL</p><h3>{t}</h3><p>{c}</p></article>)}</section></>}
      {page==='contact'&&<><PageIntro eyebrow="WE WOULD LOVE TO HEAR FROM YOU" title={<>Let's start<br/><em>a conversation.</em></>} copy="Questions about a fragrance, an order, or a collaboration? Our team is here to help."/><section className="contact-panel section-pad"><div><p className="eyebrow">GET IN TOUCH</p><h2>Every good story<br/>starts somewhere.</h2><a href="mailto:hello@feol.in">hello@feol.in <ArrowUpRight size={15}/></a><p className="muted">Replace this demo contact address with your verified business email before launch.</p></div><div className="contact-note"><Mail/><p>For order support, include your order number so we can help you faster.</p></div></section></>}
      {page==='account'&&<section className="account-section"><div className="account-card"><p className="eyebrow">YOUR FEOL ACCOUNT</p><h1>Welcome<br/><em>back.</em></h1><p className="muted">Sign in with your mobile number to access your account.</p>{authStep==='phone'?<form onSubmit={sendOtp}><label>PHONE NUMBER</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91 98765 43210" required/><button className="button button-dark full" disabled={busy}>{busy?'SENDING…':'SEND OTP'} <ArrowRight size={16}/></button></form>:<form onSubmit={verifyOtp}><label>ONE-TIME PASSWORD</label><input value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter 6-digit OTP" required/><button className="button button-dark full" disabled={busy}>{busy?'VERIFYING…':'VERIFY & SIGN IN'}</button></form>}{authMessage&&<p className="form-message">{authMessage}</p>}{!supabase&&<p className="form-hint">OTP is in setup mode. Add Supabase environment variables and configure an SMS provider to activate it.</p>}</div></section>}
    </main>
    <footer className="footer"><div className="footer-top"><div><button className="wordmark footer-logo" onClick={()=>navigate('home')}>FEOL<span>®</span></button><p>A signature in every note.</p></div><div className="footer-links"><div><b>EXPLORE</b><button onClick={()=>navigate('shop')}>Shop all</button><button onClick={()=>navigate('story')}>Our story</button><button onClick={()=>navigate('journal')}>Journal</button></div><div><b>HELP</b><button onClick={()=>navigate('contact')}>Contact</button><button onClick={()=>navigate('account')}>My account</button><span>Shipping & returns</span></div><div><b>FOLLOW</b><a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram <ArrowUpRight size={13}/></a><a href="mailto:hello@feol.in">Email <ArrowUpRight size={13}/></a></div></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} FEOL FRAGRANCES</span><span>MADE TO BE FELT.</span><span>PRIVACY · TERMS</span></div></footer>
    {cartOpen&&<div className="drawer-backdrop" onClick={()=>setCartOpen(false)}><aside className="cart-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>YOUR BAG <span>({count})</span></h2><button className="icon-btn" onClick={()=>setCartOpen(false)}><X/></button></div>{count===0?<div className="empty-cart"><ShoppingBag size={30}/><p>Your bag is waiting for something unforgettable.</p><button className="text-link" onClick={()=>navigate('shop')}>EXPLORE THE COLLECTION <ArrowRight size={15}/></button></div>:<><div className="cart-items">{products.filter(p=>cart[p.id]).map(p=><div className="cart-item" key={p.id}><img src={p.image}/><div><b>{p.name}</b><small>{p.size}</small><strong>₹{p.price.toLocaleString('en-IN')}</strong><div className="quantity"><button onClick={()=>change(p.id,-1)}><Minus size={12}/></button><span>{cart[p.id]}</span><button onClick={()=>change(p.id,1)}><Plus size={12}/></button></div></div></div>)}</div><div className="cart-summary"><div><span>SUBTOTAL</span><b>₹{total.toLocaleString('en-IN')}</b></div><form className="shipping-quote-form" onSubmit={checkShipping}><label>DELIVERY PIN CODE</label><div className="shipping-pin-row"><input inputMode="numeric" maxLength={6} value={deliveryPin} onChange={e=>{setDeliveryPin(e.target.value.replace(/\D/g,'').slice(0,6));setShippingQuote(null);}} placeholder="Enter 6-digit PIN code" required/><button className="button button-dark" disabled={quoteBusy}>{quoteBusy?'CHECKING…':'CHECK RATE'}</button></div></form>{shippingQuote&&<div className="shipping-quote-result"><span>DELIVERY · {shippingQuote.courier_name}</span><b>₹{Number(shippingQuote.rate).toFixed(2)}</b>{shippingQuote.estimated_days&&<small>Estimated {shippingQuote.estimated_days} days</small>}</div>}<small>Live courier pricing varies by destination and serviceability.</small><div className="checkout-fields"><label>DELIVERY DETAILS</label><input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="Full name" autoComplete="name"/><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Mobile number with country code" autoComplete="tel"/><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" type="email" autoComplete="email"/><input value={addressLine} onChange={e=>setAddressLine(e.target.value)} placeholder="House / street / area" autoComplete="street-address"/><div className="shipping-pin-row"><input value={addressCity} onChange={e=>setAddressCity(e.target.value)} placeholder="City"/><input value={addressState} onChange={e=>setAddressState(e.target.value)} placeholder="State"/></div></div><button className="button button-dark full" onClick={checkout} disabled={!shippingQuote||busy}>{busy?"PREPARING CHECKOUT…":"PAY SECURELY WITH RAZORPAY"} <ArrowRight size={16}/></button>{notice&&<p className="form-message">{notice}</p>}</div></>}</aside></div>}
  </div>;
}

function PageIntro({eyebrow,title,copy}){return <section className="page-intro section-pad"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{copy}</p></section>}
function ProductSection({add,onView}){return <section className="products-section section-pad"><div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>Find your <em>feeling.</em></h2></div><span>01 — 04</span></div><div className="product-grid">{products.map((p,i)=><article className="product-card" key={p.id}><button className="product-image" onClick={()=>onView(p)}><img src={p.image} alt={p.name}/>{p.tag&&<span className="product-tag">{p.tag}</span>}<span className="quick-view">QUICK VIEW <ArrowUpRight size={14}/></span></button><div className="product-info"><div><p className="eyebrow">{p.family}</p><h3>{p.name}</h3><p>{p.notes}</p></div><div className="product-buy"><b>₹{p.price.toLocaleString('en-IN')}</b><button onClick={()=>add(p.id)} aria-label={'Add '+p.name+' to bag'}><Plus size={17}/></button></div></div></article>)}</div></section>}
function Newsletter(){const [value,setValue]=useState('');const [done,setDone]=useState(false);return <section className="newsletter section-pad"><Sparkles/><p className="eyebrow">A NOTE FROM FEOL</p><h2>Good things<br/><em>linger.</em></h2><p>Sign up for new releases, thoughtful notes, and a little inspiration.</p><form onSubmit={e=>{e.preventDefault();setDone(true);}}><input type="email" placeholder="YOUR EMAIL ADDRESS" value={value} onChange={e=>setValue(e.target.value)} required/><button aria-label="Subscribe"><ArrowRight/></button></form>{done&&<small>Thank you. Newsletter signup demo received.</small>}</section>}
createRoot(document.getElementById('root')).render(<App/>);