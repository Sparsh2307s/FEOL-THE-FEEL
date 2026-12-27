import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight,
  Heart, Instagram, Mail, Menu, Minus, Plus, Search, ShieldCheck, ShoppingBag,
  SlidersHorizontal, Sparkles, Truck, UserRound, X, Package, Clock3
} from 'lucide-react';
import './styles.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const apiUrl = (import.meta.env.VITE_FEOL_API_URL || '').replace(/\/$/, '');
export const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const products = [
  { id:'noir', name:'NOIR', full:'FEOL NOIR', family:'WOODY · AMBER', notes:'Black amber, cedarwood, smoked vanilla', price:2499, size:'50 ML', image:'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1200&q=88', tag:'BESTSELLER', category:'Warm', description:'A deep, magnetic composition with a warm amber heart and a quietly smoky finish. Made for evenings that become stories.', top:'Pink pepper · Bergamot', heart:'Black amber · Cedarwood', base:'Smoked vanilla · Vetiver' },
  { id:'blush', name:'BLUSH', full:'FEOL BLUSH', family:'FLORAL · MUSK', notes:'Rose petals, white musk, warm sandalwood', price:2299, size:'50 ML', image:'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1200&q=88', tag:'NEW ARRIVAL', category:'Floral', description:'Soft, expressive and beautifully composed. Fresh rose petals meet a clean musk and a gentle sandalwood trail.', top:'Peony · Mandarin', heart:'Rose petals · Jasmine', base:'White musk · Sandalwood' },
  { id:'azure', name:'AZURE', full:'FEOL AZURE', family:'FRESH · AQUATIC', notes:'Bergamot, sea salt, driftwood', price:2199, size:'50 ML', image:'https://images.unsplash.com/photo-1595425970377-c9703cf48b6d?auto=format&fit=crop&w=1200&q=88', tag:'', category:'Fresh', description:'A clear breath of open air. Bright citrus and mineral freshness settle into a refined driftwood base.', top:'Bergamot · Lemon zest', heart:'Sea salt · Neroli', base:'Driftwood · White musk' },
  { id:'oud', name:'OUD', full:'FEOL OUD', family:'OUD · SPICE', notes:'Oud wood, saffron, dark rose', price:2999, size:'50 ML', image:'https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1200&q=88', tag:'LIMITED', category:'Woody', description:'An intense, textured signature. Precious oud is lifted with saffron and softened by a dark, velvety rose.', top:'Saffron · Cardamom', heart:'Dark rose · Incense', base:'Oud wood · Patchouli' }
];
const money = value => '₹' + Number(value || 0).toLocaleString('en-IN');
const readStore = (key, fallback) => { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; } catch { return fallback; } };

function App() {
  const [page,setPage] = useState('home');
  const [cart,setCart] = useState(()=>readStore('feol-cart',{}));
  const [wishlist,setWishlist] = useState(()=>readStore('feol-wishlist',[]));
  const [cartOpen,setCartOpen] = useState(false);
  const [mobileOpen,setMobileOpen] = useState(false);
  const [searchOpen,setSearchOpen] = useState(false);
  const [search,setSearch] = useState('');
  const [category,setCategory] = useState('All');
  const [sort,setSort] = useState('featured');
  const [selected,setSelected] = useState(products[0]);
  const [email,setEmail] = useState('');
  const [phone,setPhone] = useState('');
  const [customerName,setCustomerName] = useState('');
  const [addressLine,setAddressLine] = useState('');
  const [addressCity,setAddressCity] = useState('');
  const [addressState,setAddressState] = useState('');
  const [otp,setOtp] = useState('');
  const [authStep,setAuthStep] = useState('phone');
  const [authMessage,setAuthMessage] = useState('');
  const [session,setSession] = useState(null);
  const [orders,setOrders] = useState([]);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [deliveryPin,setDeliveryPin] = useState('');
  const [shippingQuote,setShippingQuote] = useState(null);
  const [quoteBusy,setQuoteBusy] = useState(false);
  const [orderPlaced,setOrderPlaced] = useState('');

  const count = Object.values(cart).reduce((sum,n)=>sum+n,0);
  const subtotal = useMemo(()=>products.reduce((sum,p)=>sum+p.price*(cart[p.id]||0),0),[cart]);
  const visibleProducts = useMemo(()=>{
    let list = products.filter(p => (category==='All'||p.category===category) && (p.full+' '+p.family+' '+p.notes).toLowerCase().includes(search.toLowerCase()));
    if(sort==='price-low') list=[...list].sort((a,b)=>a.price-b.price);
    if(sort==='price-high') list=[...list].sort((a,b)=>b.price-a.price);
    if(sort==='name') list=[...list].sort((a,b)=>a.name.localeCompare(b.name));
    return list;
  },[category,sort,search]);

  useEffect(()=>{localStorage.setItem('feol-cart',JSON.stringify(cart));},[cart]);
  useEffect(()=>{localStorage.setItem('feol-wishlist',JSON.stringify(wishlist));},[wishlist]);
  useEffect(()=>{
    if(!supabase) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);if(next)setAuthMessage('You are signed in.');});
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{if(session)loadOrders();},[session]);

  async function loadOrders(){
    if(!supabase||!session?.user?.id)return;
    const {data,error}=await supabase.from('orders').select('id,created_at,total_paise,payment_status,order_status,tracking_url,order_items(product_name,quantity)').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(20);
    if(!error)setOrders(data||[]);
  }
  const navigate = next => {setPage(next);setMobileOpen(false);setSearchOpen(false);setCartOpen(false);setNotice('');window.scrollTo({top:0,behavior:'smooth'});};
  const add = id => {setCart(old=>({...old,[id]:(old[id]||0)+1}));setNotice('Added to your bag.');};
  const change = (id,delta) => setCart(old=>{const next={...old,[id]:Math.max(0,(old[id]||0)+delta)};if(!next[id])delete next[id];return next;});
  const toggleWish = id => setWishlist(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const viewProduct = p => {setSelected(p);navigate('product');};
  const sendOtp = async e => {
    e.preventDefault();setAuthMessage('');
    if(!supabase){setAuthMessage('Account service is not configured yet. Add the Supabase public URL and anon key in Vercel.');return;}
    setBusy(true);
    try{const {error}=await supabase.auth.signInWithOtp({phone:phone.trim()});if(error)throw error;setAuthStep('otp');setAuthMessage('OTP sent. Check your messages.');}
    catch(error){setAuthMessage(error.message||'Could not send OTP.');}
    finally{setBusy(false);}
  };
  const verifyOtp = async e => {
    e.preventDefault();if(!supabase)return;setBusy(true);setAuthMessage('');
    try{const {error}=await supabase.auth.verifyOtp({phone:phone.trim(),token:otp.trim(),type:'sms'});if(error)throw error;setAuthMessage('Phone verified. Welcome to FEOL.');}
    catch(error){setAuthMessage(error.message||'OTP verification failed.');}
    finally{setBusy(false);}
  };
  const signOut = async()=>{if(supabase)await supabase.auth.signOut();setOrders([]);setAuthStep('phone');setAuthMessage('You have signed out.');};
  const checkShipping = async e => {
    e.preventDefault();setNotice('');setShippingQuote(null);
    if(!/^\\d{6}$/.test(deliveryPin)){setNotice('Enter a valid 6-digit delivery PIN code.');return;}
    if(!apiUrl){setNotice('Live shipping is not connected yet. The FEOL API must be deployed and configured.');return;}
    if(subtotal<=0){setNotice('Add a fragrance to your bag first.');return;}
    setQuoteBusy(true);
    try{
      const response=await fetch(apiUrl+'/api/shipping/quote',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({delivery_postcode:deliveryPin,cod:false,declared_value:subtotal})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not calculate delivery.');
      if(!data.serviceable)throw new Error(data.error||'Delivery is not available for this PIN code.');
      setShippingQuote(data.selected);setNotice('Delivery service confirmed for '+deliveryPin+'.');
    }catch(error){setNotice(error.message||'Unable to calculate delivery.');}
    finally{setQuoteBusy(false);}
  };
  const checkout = async()=>{
    setNotice('');
    if(!supabase||!apiUrl){setNotice('Checkout is not live yet. Supabase and the FEOL Worker API must both be configured.');return;}
    if(!session){setNotice('Sign in with your mobile number before checkout.');navigate('account');return;}
    if(!customerName.trim()||!/^\\+?[0-9]{10,15}$/.test(phone.replace(/[\\s-]/g,''))||!addressLine.trim()||!addressCity.trim()||!addressState.trim()||!/^\\d{6}$/.test(deliveryPin)){
      setNotice('Complete your name, phone, address, city, state and PIN code.');return;
    }
    if(!shippingQuote){setNotice('Check delivery availability before payment.');return;}
    setBusy(true);
    try{
      const items=products.filter(p=>cart[p.id]>0).map(p=>({product_id:p.id,quantity:cart[p.id]}));
      const response=await fetch(apiUrl+'/api/payments/create-order',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({customer_name:customerName.trim(),phone:phone.replace(/[\\s-]/g,''),email:email.trim(),address:{line1:addressLine.trim(),city:addressCity.trim(),state:addressState.trim(),postal_code:deliveryPin,country:'India'},items})});
      const order=await response.json();if(!response.ok)throw new Error(order.error||'Unable to create your order.');
      if(!window.Razorpay)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=resolve;script.onerror=()=>reject(new Error('Unable to load secure payment checkout.'));document.body.appendChild(script);});
      const payment=new window.Razorpay({key:order.key_id,amount:order.amount,currency:order.currency||'INR',name:'FEOL',description:'FEOL fragrance order',order_id:order.razorpay_order_id,prefill:{name:customerName,email,contact:phone},theme:{color:'#9b7657'},handler:async result=>{
        try{
          const verified=await fetch(apiUrl+'/api/payments/verify',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({order_id:order.order_id,razorpay_order_id:result.razorpay_order_id,razorpay_payment_id:result.razorpay_payment_id,razorpay_signature:result.razorpay_signature})});
          const confirmation=await verified.json();if(!verified.ok)throw new Error(confirmation.error||'Payment verification failed.');
          setOrderPlaced(order.order_id);setCart({});setShippingQuote(null);setCartOpen(false);setPage('success');loadOrders();
        }catch(error){setNotice('Payment confirmation needs support: '+error.message);}
      },modal:{ondismiss:()=>setNotice('Payment was not completed. Your bag is still saved.')}});
      payment.on('payment.failed',event=>setNotice(event.error?.description||'Payment failed. Please try again.'));
      payment.open();
    }catch(error){setNotice(error.message||'Checkout could not be completed.');}
    finally{setBusy(false);}
  };

  const navItems=[['home','HOME'],['shop','FRAGRANCES'],['story','OUR STORY'],['journal','THE SCENT EDIT'],['contact','CONTACT']];
  return <div className="feol-app">
    <div className="topline"><span>COMPLIMENTARY DELIVERY ON ORDERS ABOVE ₹2,999</span><span className="topline-center">A SIGNATURE IN EVERY NOTE</span><span>CRAFTED TO BE REMEMBERED</span></div>
    <header className="site-header">
      <button className="mobile-trigger" onClick={()=>setMobileOpen(!mobileOpen)} aria-label="Open navigation">{mobileOpen?<X/>:<Menu/>}</button>
      <button className="brandmark" onClick={()=>navigate('home')}>FEOL<span>®</span></button>
      <nav className="main-nav">{navItems.map(([id,label])=><button key={id} className={page===id?'nav-item selected':'nav-item'} onClick={()=>navigate(id)}>{label}</button>)}</nav>
      <div className="header-tools">
        <button className="tool-button" onClick={()=>setSearchOpen(true)} aria-label="Search"><Search/></button>
        <button className="tool-button account-tool" onClick={()=>navigate(session?'orders':'account')} aria-label="Account"><UserRound/></button>
        <button className="tool-button bag-tool" onClick={()=>setCartOpen(true)} aria-label="Shopping bag"><ShoppingBag/><span>{count}</span></button>
      </div>
    </header>
    {mobileOpen&&<div className="mobile-panel">{navItems.map(([id,label])=><button key={id} onClick={()=>navigate(id)}>{label}<ArrowUpRight size={16}/></button>)}<button onClick={()=>navigate(session?'orders':'account')}>MY ACCOUNT <ArrowUpRight size={16}/></button></div>}
    {searchOpen&&<div className="search-layer"><div className="search-box"><Search/><input autoFocus value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search fragrances, notes, moods..."/><button onClick={()=>{setSearchOpen(false);navigate('shop');}}><ArrowRight/></button><button className="tool-button" onClick={()=>setSearchOpen(false)}><X/></button></div><div className="search-suggestions">{products.filter(p=>(p.full+' '+p.notes).toLowerCase().includes(search.toLowerCase())).map(p=><button key={p.id} onClick={()=>{setSearchOpen(false);viewProduct(p);}}>{p.full}<span>{p.family}</span></button>)}</div></div>}
    <main>
      {page==='home'&&<Home navigate={navigate} viewProduct={viewProduct} add={add} toggleWish={toggleWish} wishlist={wishlist}/>}
      {page==='shop'&&<section className="shop-page"><div className="shop-hero"><p className="eyebrow">THE FEOL COLLECTION / 01—04</p><h1>Find your<br/><i>feeling.</i></h1><p>Four distinct compositions. A thousand ways to make them yours.</p></div><div className="catalog-toolbar"><div className="category-tabs">{['All','Warm','Floral','Fresh','Woody'].map(c=><button className={category===c?'active':''} onClick={()=>setCategory(c)} key={c}>{c}</button>)}</div><label className="sort-control"><SlidersHorizontal size={15}/><select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option></select><ChevronDown size={14}/></label></div><ProductGrid items={visibleProducts} add={add} viewProduct={viewProduct} toggleWish={toggleWish} wishlist={wishlist}/></section>}
      {page==='product'&&<ProductPage product={selected} add={add} toggleWish={toggleWish} wishlist={wishlist} back={()=>navigate('shop')}/>}
      {page==='story'&&<StoryPage/>}
      {page==='journal'&&<JournalPage/>}
      {page==='contact'&&<ContactPage/>}
      {page==='account'&&<section className="account-page"><div className="account-art"><img src="https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=85"/><div><span>FEOL / PRIVATE CLIENT</span><h2>Your ritual.<br/><i>Your world.</i></h2></div></div><div className="account-form-wrap"><p className="eyebrow">YOUR FEOL ACCOUNT</p><h1>{session?'Welcome back.':'A little more personal.'}</h1><p>Sign in with your mobile number to view your orders and keep your fragrance journey close.</p>{session?<div className="signed-in"><div className="signed-avatar"><UserRound/></div><b>{session.user.phone||session.user.email}</b><p>Your account is active.</p><button className="dark-button" onClick={()=>navigate('orders')}>VIEW MY ORDERS <ArrowRight size={16}/></button><button className="quiet-button" onClick={signOut}>SIGN OUT</button></div>:authStep==='phone'?<form onSubmit={sendOtp} className="auth-form"><label>MOBILE NUMBER</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91 98765 43210" autoComplete="tel" required/><button className="dark-button" disabled={busy}>{busy?'SENDING CODE…':'SEND SECURE OTP'} <ArrowRight size={16}/></button></form>:<form onSubmit={verifyOtp} className="auth-form"><label>6-DIGIT VERIFICATION CODE</label><input value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter OTP" inputMode="numeric" maxLength={6} required/><button className="dark-button" disabled={busy}>{busy?'VERIFYING…':'VERIFY & SIGN IN'} <ArrowRight size={16}/></button><button type="button" className="quiet-button" onClick={()=>setAuthStep('phone')}>CHANGE NUMBER</button></form>}{authMessage&&<p className="inline-message">{authMessage}</p>}{!supabase&&<p className="setup-note">Phone login activates after Supabase Auth and an SMS provider are configured.</p>}</div></section>}
      {page==='orders'&&<section className="orders-page"><p className="eyebrow">PRIVATE CLIENT / ORDER HISTORY</p><h1>Your orders.</h1>{!session?<div className="empty-state"><Package/><p>Sign in to view your orders.</p><button className="dark-button" onClick={()=>navigate('account')}>SIGN IN</button></div>:orders.length===0?<div className="empty-state"><Package/><p>Your first FEOL order is waiting.</p><button className="dark-button" onClick={()=>navigate('shop')}>EXPLORE FRAGRANCES</button></div>:<div className="orders-list">{orders.map(o=><article className="order-card" key={o.id}><div><span>ORDER / {o.id.slice(0,8).toUpperCase()}</span><b>{new Date(o.created_at).toLocaleDateString('en-IN')}</b></div><div>{(o.order_items||[]).map(i=><p key={i.product_name}>{i.product_name} × {i.quantity}</p>)}</div><strong>{money(o.total_paise/100)}</strong><em>{(o.order_status||o.payment_status||'PROCESSING').replaceAll('_',' ')}</em>{o.tracking_url&&<a href={o.tracking_url} target="_blank" rel="noreferrer">TRACK ORDER <ArrowUpRight size={14}/></a>}</article>)}</div>}</section>}
      {page==='success'&&<section className="success-page"><div className="success-icon"><Check/></div><p className="eyebrow">ORDER CONFIRMED</p><h1>Thank you.<br/><i>Stay unforgettable.</i></h1><p>Your payment was verified and your order is now confirmed.</p><div className="success-order">ORDER REFERENCE <b>{orderPlaced}</b></div><button className="dark-button" onClick={()=>navigate('orders')}>VIEW MY ORDERS <ArrowRight size={16}/></button><button className="quiet-button" onClick={()=>navigate('shop')}>CONTINUE DISCOVERING</button></section>}
    </main>
    <Footer navigate={navigate}/>
    {cartOpen&&<div className="drawer-scrim" onClick={()=>setCartOpen(false)}><aside className="bag-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-title"><div><p className="eyebrow">YOUR SELECTION</p><h2>The bag <span>({count})</span></h2></div><button className="tool-button" onClick={()=>setCartOpen(false)}><X/></button></div>{count===0?<div className="empty-bag"><ShoppingBag/><h3>Something beautiful<br/>belongs here.</h3><button className="dark-button" onClick={()=>navigate('shop')}>DISCOVER THE COLLECTION <ArrowRight size={15}/></button></div>:<><div className="bag-lines">{products.filter(p=>cart[p.id]).map(p=><div className="bag-line" key={p.id}><img src={p.image}/><div className="bag-line-info"><span>{p.family}</span><b>{p.full}</b><small>{p.size} · {money(p.price)}</small><div className="qty-control"><button onClick={()=>change(p.id,-1)}><Minus size={13}/></button><span>{cart[p.id]}</span><button onClick={()=>change(p.id,1)}><Plus size={13}/></button></div></div><strong>{money(p.price*cart[p.id])}</strong></div>)}</div><div className="bag-checkout"><div className="bag-subtotal"><span>SUBTOTAL</span><b>{money(subtotal)}</b></div><p className="bag-hint">Taxes are included where applicable. Delivery is calculated for your PIN code.</p><form className="pin-form" onSubmit={checkShipping}><label>DELIVERY POSTCODE</label><div><input value={deliveryPin} onChange={e=>{setDeliveryPin(e.target.value.replace(/\\D/g,'').slice(0,6));setShippingQuote(null);}} inputMode="numeric" maxLength={6} placeholder="6-digit PIN code" required/><button disabled={quoteBusy}>{quoteBusy?'CHECKING':'CHECK RATE'}</button></div></form>{shippingQuote&&<div className="rate-row"><span><Truck size={14}/> {shippingQuote.courier_name}</span><b>{money(shippingQuote.rate)}</b></div>}{notice&&<p className="inline-message">{notice}</p>}<div className="bag-total"><span>ESTIMATED TOTAL</span><b>{money(subtotal+(shippingQuote?Number(shippingQuote.rate):0))}</b></div><div className="checkout-customer"><p className="eyebrow">DELIVERY DETAILS</p><input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="Full name" autoComplete="name"/><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Mobile number" autoComplete="tel"/><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" type="email" autoComplete="email"/><input value={addressLine} onChange={e=>setAddressLine(e.target.value)} placeholder="House, street and area" autoComplete="street-address"/><div><input value={addressCity} onChange={e=>setAddressCity(e.target.value)} placeholder="City"/><input value={addressState} onChange={e=>setAddressState(e.target.value)} placeholder="State"/></div></div><button className="dark-button pay-button" onClick={checkout} disabled={busy||!shippingQuote}>{busy?'PREPARING SECURE PAYMENT':'CONTINUE TO SECURE PAYMENT'} <ArrowRight size={16}/></button><div className="secure-note"><ShieldCheck size={15}/> SECURE PAYMENT · RAZORPAY</div></div></>}</aside></div>}
  </div>;
}

function Home({navigate,viewProduct,add,toggleWish,wishlist}){
  return <><section className="hero-new"><img className="hero-photo" src="https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=2200&q=90"/><div className="hero-shade"/><div className="hero-copy-new"><p className="eyebrow light">THE ART OF BEING REMEMBERED / EST. FEOL</p><h1>Leave a little<br/><i>of you behind.</i></h1><p>Modern fragrance. Intimate rituals. An unmistakable presence.</p><button className="light-button" onClick={()=>navigate('shop')}>DISCOVER THE COLLECTION <ArrowUpRight size={16}/></button></div><div className="hero-caption">EAU DE PARFUM / MADE TO BE FELT</div><div className="hero-scroll"><span>SCROLL TO DISCOVER</span><ArrowDown size={15}/></div></section>
  <section className="manifesto"><div className="manifesto-mark">F.</div><div><p className="eyebrow">A DIFFERENT KIND OF PRESENCE</p><h2>Not just a fragrance.<br/><i>A feeling, made tangible.</i></h2><p>For the moments you remember, and the ones that remember you. Discover scents composed to become part of your story.</p><button className="under-link" onClick={()=>navigate('story')}>THE FEOL PHILOSOPHY <ArrowUpRight size={15}/></button></div></section>
  <section className="home-collection"><div className="section-top"><div><p className="eyebrow">THE COLLECTION / 01—04</p><h2>Find your <i>feeling.</i></h2></div><button className="under-link" onClick={()=>navigate('shop')}>VIEW ALL FRAGRANCES <ArrowRight size={15}/></button></div><ProductGrid items={products} add={add} viewProduct={viewProduct} toggleWish={toggleWish} wishlist={wishlist}/></section>
  <section className="campaign-new"><img src="https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=2000&q=85"/><div><p className="eyebrow light">THE FEOL RITUAL</p><h2>Make every<br/><i>entrance yours.</i></h2><button className="light-button" onClick={()=>navigate('shop')}>FIND YOUR SIGNATURE <ArrowUpRight size={15}/></button></div></section>
  <section className="note-strip"><div><span>01 / COMPOSITION</span><b>Considered ingredients</b></div><div><span>02 / CHARACTER</span><b>Made to be remembered</b></div><div><span>03 / EXPERIENCE</span><b>Every detail, intentional</b></div></section>
  <section className="newsletter-new"><Sparkles/><p className="eyebrow">LETTERS FROM FEOL</p><h2>A little note<br/><i>worth opening.</i></h2><p>New releases, fragrance stories and private first looks.</p><a href="mailto:hello@feol.in?subject=FEOL%20Newsletter%20Subscription">JOIN THE FEOL LIST <ArrowUpRight size={15}/></a><small>Opens your email app to request subscription.</small></section></>;
}

function ProductGrid({items,add,viewProduct,toggleWish,wishlist}){
  return <div className="product-grid-new">{items.length?items.map((p,index)=><article className="product-tile" key={p.id}><div className="tile-image"><button className="tile-photo" onClick={()=>viewProduct(p)}><img src={p.image} alt={p.full}/></button>{p.tag&&<span className="tile-tag">{p.tag}</span>}<button className={wishlist.includes(p.id)?'wish-button wished':'wish-button'} onClick={()=>toggleWish(p.id)} aria-label="Toggle wishlist"><Heart size={17} fill={wishlist.includes(p.id)?'currentColor':'none'}/></button><button className="tile-add" onClick={()=>add(p.id)}>ADD TO BAG <Plus size={15}/></button></div><div className="tile-info"><div><span>{p.family}</span><h3>{p.full}</h3><p>{p.notes}</p></div><b>{money(p.price)}</b></div></article>):<div className="no-results">No fragrances match this search. Try another note or family.</div>) : null}</div>;
}

function ProductPage({product,add,toggleWish,wishlist,back}){
  const [tab,setTab]=useState('story');
  const wished=wishlist.includes(product.id);
  return <section className="product-page"><button className="back-link" onClick={back}><ArrowLeft size={15}/> BACK TO COLLECTION</button><div className="product-showcase"><div className="product-main-image"><img src={product.image} alt={product.full}/><span>FEOL / EAU DE PARFUM</span></div><div className="product-information"><p className="eyebrow">{product.family} / 50 ML</p><h1>{product.full}</h1><p className="product-lead">{product.description}</p><div className="product-price">{money(product.price)} <span>INCLUSIVE OF TAXES</span></div><div className="product-actions"><button className="dark-button" onClick={()=>add(product.id)}>ADD TO BAG <ShoppingBag size={16}/></button><button className={wished?'wish-large wished':'wish-large'} onClick={()=>toggleWish(product.id)}><Heart fill={wished?'currentColor':'none'}/></button></div><div className="product-assurances"><div><Truck/><span>DELIVERY ACROSS INDIA</span></div><div><ShieldCheck/><span>SECURE CHECKOUT</span></div><div><Package/><span>CAREFULLY PACKED</span></div></div><div className="scent-accordion"><div className="accordion-tabs"><button className={tab==='story'?'active':''} onClick={()=>setTab('story')}>THE SCENT</button><button className={tab==='notes'?'active':''} onClick={()=>setTab('notes')}>NOTES</button><button className={tab==='details'?'active':''} onClick={()=>setTab('details')}>DETAILS</button></div>{tab==='story'?<p>{product.description}</p>:tab==='notes'?<div className="note-list"><div><span>TOP</span><b>{product.top}</b></div><div><span>HEART</span><b>{product.heart}</b></div><div><span>BASE</span><b>{product.base}</b></div></div>:<p>50 ML · Eau de Parfum · Designed for everyday rituals and memorable occasions. Store away from direct sunlight and heat.</p>}</div></div></div><div className="product-bottom-note"><span>THE FEOL COLLECTION</span><b>Wear the feeling.</b><span>01 / 04</span></div></section>;
}

function StoryPage(){return <section className="editorial-page"><div className="editorial-hero"><img src="https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=2000&q=85"/><div><p className="eyebrow light">THE FEOL POINT OF VIEW</p><h1>Made to leave<br/><i>a feeling.</i></h1></div></div><div className="editorial-body"><p className="eyebrow">OUR PHILOSOPHY</p><h2>Presence is not<br/>about being loud.<br/><i>It is about being felt.</i></h2><div><p>FEOL was imagined around a simple thought: fragrance is one of the most personal ways to express who you are. It moves with you, changes with you, and leaves a memory long after a moment has passed.</p><p>We create modern scent identities with character, warmth and intention. Each composition is an invitation to make the everyday feel considered — a small ritual that belongs entirely to you.</p><p>We believe in thoughtful details, expressive simplicity and the quiet confidence of a signature that feels like your own.</p></div></div><div className="story-values"><div><span>01</span><b>INTENTION</b><p>Every note has a reason to be there.</p></div><div><span>02</span><b>IDENTITY</b><p>Fragrance should feel unmistakably personal.</p></div><div><span>03</span><b>MEMORY</b><p>The best impressions stay with you.</p></div></div></section>}

function JournalPage(){const entries=[['THE LANGUAGE OF NOTES','A fragrance is a story told in layers. Top, heart and base notes each play their part.','photo-1596462502278-27bfdc403348'],['FINDING YOUR SIGNATURE','The most memorable scent is the one that feels like it was always yours.','photo-1541643600914-78b084683601'],['A RITUAL, NOT A ROUTINE','Make getting ready a moment that belongs entirely to you.','photo-1608571423902-eed4a5ad8108']];return <section className="journal-page"><div className="shop-hero"><p className="eyebrow">NOTES FROM FEOL / JOURNAL</p><h1>The scent<br/><i>edit.</i></h1><p>Thoughts on fragrance, rituals and the art of making an impression.</p></div><div className="journal-cards">{entries.map(([title,copy,img],i)=><article key={title}><img src={'https://images.unsplash.com/'+img+'?auto=format&fit=crop&w=1100&q=85'}/><span>VOL. 0{i+1} / THE FEOL JOURNAL</span><h2>{title}</h2><p>{copy}</p></article>)}</div></section>}

function ContactPage(){return <section className="contact-page"><p className="eyebrow">WE WOULD LOVE TO HEAR FROM YOU</p><h1>Let's start<br/><i>a conversation.</i></h1><p>Questions about a fragrance, an order or a collaboration? Our team is here to help.</p><div className="contact-cards"><a href="mailto:hello@feol.in"><Mail/><span>GENERAL ENQUIRIES</span><b>hello@feol.in</b><ArrowUpRight/></a><a href="https://instagram.com" target="_blank" rel="noreferrer"><Instagram/><span>FOLLOW THE WORLD OF FEOL</span><b>Instagram</b><ArrowUpRight/></a></div><small>Replace hello@feol.in with your verified business inbox before launch.</small></section>}

function Footer({navigate}){return <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><button className="brandmark" onClick={()=>navigate('home')}>FEOL<span>®</span></button><p>A signature in every note.</p><span>MODERN FRAGRANCE / MADE TO BE FELT</span></div><div className="footer-col"><b>DISCOVER</b><button onClick={()=>navigate('shop')}>All fragrances</button><button onClick={()=>navigate('story')}>Our story</button><button onClick={()=>navigate('journal')}>The scent edit</button></div><div className="footer-col"><b>CLIENT CARE</b><button onClick={()=>navigate('contact')}>Contact</button><button onClick={()=>navigate('account')}>My account</button><button onClick={()=>navigate('orders')}>Order history</button></div><div className="footer-col"><b>STAY CONNECTED</b><a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram <ArrowUpRight size={14}/></a><a href="mailto:hello@feol.in">Email <ArrowUpRight size={14}/></a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} FEOL FRAGRANCES</span><span>INDIA / ENGLISH / INR ₹</span><span>MADE TO BE FELT.</span></div></footer>}

createRoot(document.getElementById('root')).render(<App/>);
