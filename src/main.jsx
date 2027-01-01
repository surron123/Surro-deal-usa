import React,{useEffect,useMemo,useState} from 'react'
import{createRoot}from'react-dom/client'
import{createClient}from'@supabase/supabase-js'
import{ShoppingBag,Menu,X,ShieldCheck,Bike,Wrench,Plus,Minus,Trash2,LogOut,Package,ImagePlus,CheckCircle,AlertCircle,Truck,Search,Copy,Mail}from'lucide-react'
import'./style.css'
const supabase=import.meta.env.VITE_SUPABASE_URL&&import.meta.env.VITE_SUPABASE_ANON_KEY?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY):null
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n||0))
const emptyForm={name:'',category:'Bikes',price:'',compare_at_price:'',description:'',image_url:'',images:'',colors:'',video_url:'',stock:0,featured:false,published:true}
const emptyShip={customer_name:'',customer_phone:'',customer_email:'',product:'',origin:'',destination:'',current_location:'',estimated_delivery:''}
const discount=p=>p.compare_at_price&&Number(p.compare_at_price)>Number(p.price)?Math.round((1-p.price/p.compare_at_price)*100):0
const gallery=p=>Array.from(new Set([p.image_url].concat(Array.isArray(p.images)?p.images:[]).filter(Boolean)))
const label=s=>({new:'Order received',contacted:'Contacted',confirmed:'Confirmed',preparing:'Preparing',shipped:'Shipped',in_transit:'In transit',out_for_delivery:'Out for delivery',delivered:'Delivered',on_hold:'ON HOLD',cancelled:'Cancelled'}[s]||s)
const steps=['preparing','shipped','in_transit','out_for_delivery','delivered']
const holdDefault='Your shipment is temporarily on hold due to an issue during transit. Please contact our support team for more information.'
function App(){
const[products,setProducts]=useState([]),[reviews,setReviews]=useState([]),[shipments,setShipments]=useState([]),[orders,setOrders]=useState([])
const[settings,setSettings]=useState({store_name:'SURON DEAL USA',email:'',phone:'',whatsapp:'',announcement:'Electric bikes, parts & gear across the USA'})
const[cart,setCart]=useState(()=>JSON.parse(localStorage.getItem('sdu-cart')||'[]'))
const[category,setCategory]=useState('All'),[cartOpen,setCartOpen]=useState(false),[adminOpen,setAdminOpen]=useState(false)
const[session,setSession]=useState(null),[isAdmin,setIsAdmin]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState('')
const[notice,setNotice]=useState(''),[loading,setLoading]=useState(false),[tab,setTab]=useState('products'),[mobileMenu,setMobileMenu]=useState(false)
const[order,setOrder]=useState({name:'',email:'',phone:'',address:'',city:'',state:'',zip:'',notes:''})
const[editing,setEditing]=useState(null),[form,setForm]=useState(emptyForm),[shipForm,setShipForm]=useState(emptyShip)
const[reviewForm,setReviewForm]=useState({customer_name:'',state:'',rating:5,comment:'',image_url:''}),[uploading,setUploading]=useState(false)
const[selected,setSelected]=useState(null),[selImg,setSelImg]=useState(''),[selColor,setSelColor]=useState('')
const[track,setTrack]=useState({code:'',email:''}),[trackResult,setTrackResult]=useState(null)
useEffect(()=>{localStorage.setItem('sdu-cart',JSON.stringify(cart))},[cart])
useEffect(()=>{if(!supabase)return;loadStore();supabase.auth.getSession().then(res=>setSession(res.data.session));supabase.auth.onAuthStateChange((event,s)=>setSession(s))},[])
useEffect(()=>{checkAdmin()},[session])
useEffect(()=>{if(isAdmin&&adminOpen){loadOrders();loadShipments()}},[isAdmin,adminOpen])
useEffect(()=>{const m=window.location.hash.match(/code=([^&]+)/);if(m&&supabase){const code=decodeURIComponent(m[1]);setTrack(t=>Object.assign({},t,{code:code}));setTimeout(()=>{const el=document.getElementById('track');if(el)el.scrollIntoView();searchTrack(code,'')},800)}},[])
async function loadStore(){const p=await supabase.from('products').select('*').order('created_at',{ascending:false});const s=await supabase.from('store_settings').select('*').eq('id',1).maybeSingle();const r=await supabase.from('reviews').select('*').order('created_at',{ascending:false}).limit(30);if(p.error)setNotice(p.error.message);setProducts(p.data||[]);setReviews(r.data||[]);if(s.data)setSettings(s.data)}
async function checkAdmin(){if(!supabase||!session){setIsAdmin(false);return}const res=await supabase.rpc('is_store_admin');setIsAdmin(!res.error&&res.data===true)}
async function loadOrders(){const res=await supabase.from('orders').select('*').order('created_at',{ascending:false}).limit(100);if(res.error)setNotice(res.error.message);else setOrders(res.data||[])}
async function loadShipments(){const res=await supabase.from('shipments').select('*').order('created_at',{ascending:false}).limit(100);if(res.error)setNotice(res.error.message);else setShipments(res.data||[])}
const total=useMemo(()=>cart.reduce((s,x)=>s+x.price*x.qty,0),[cart])
const visible=products.filter(p=>category==='All'||p.category===category)
function add(p,color){color=color||'';const key=p.id+'|'+color;setCart(old=>{const f=old.find(x=>x.key===key);return f?old.map(x=>x.key===key?Object.assign({},x,{qty:x.qty+1}):x):old.concat([{key:key,id:p.id,name:p.name,price:p.price,image_url:p.image_url,color:color,qty:1}])});setNotice('Added to cart')}
function openProduct(p){setSelected(p);setSelImg(gallery(p)[0]||'');setSelColor((p.colors||[])[0]||'')}
async function signIn(e){e.preventDefault();setLoading(true);const res=await supabase.auth.signInWithPassword({email:email,password:password});setLoading(false);setNotice(res.error?res.error.message:'Signed in.')}
async function signOut(){await supabase.auth.signOut();setIsAdmin(false);setNotice('Signed out.')}
function newProduct(){setEditing(null);setForm(emptyForm)}
function editProduct(p){setEditing(p.id);setForm(Object.assign({},emptyForm,p,{price:String(p.price),compare_at_price:p.compare_at_price||'',images:(p.images||[]).join('\n'),colors:(p.colors||[]).join(', ')}))}
async function upload(file,cb){if(!file)return;setUploading(true);const path=crypto.randomUUID()+'.'+file.name.split('.').pop();const res=await supabase.storage.from('product-images').upload(path,file);if(res.error)setNotice(res.error.message);else{const pub=supabase.storage.from('product-images').getPublicUrl(path);cb(pub.data.publicUrl);setNotice('Photo uploaded.')}setUploading(false)}
async function saveProduct(e){e.preventDefault();const payload={name:form.name,category:form.category,price:Number(form.price),compare_at_price:form.compare_at_price?Number(form.compare_at_price):null,description:form.description,image_url:form.image_url,images:form.images.split('\n').map(x=>x.trim()).filter(Boolean),colors:form.colors.split(',').map(x=>x.trim()).filter(Boolean),video_url:form.video_url||'',stock:Number(form.stock||0),featured:!!form.featured,published:!!form.published};const res=editing?await supabase.from('products').update(payload).eq('id',editing):await supabase.from('products').insert(payload);if(res.error){setNotice(res.error.message);return}setNotice('Product saved.');newProduct();loadStore()}
async function deleteProduct(id){if(!confirm('Delete this product?'))return;const res=await supabase.from('products').delete().eq('id',id);setNotice(res.error?res.error.message:'Product deleted.');loadStore()}
async function saveSettings(e){e.preventDefault();const res=await supabase.from('store_settings').upsert(Object.assign({},settings,{id:1}));setNotice(res.error?res.error.message:'Store details saved.')}
async function saveReview(e){e.preventDefault();const res=await supabase.from('reviews').insert(Object.assign({},reviewForm,{rating:Number(reviewForm.rating)}));if(res.error){setNotice(res.error.message);return}setNotice('Review saved.');setReviewForm({customer_name:'',state:'',rating:5,comment:'',image_url:''});loadStore()}
async function deleteReview(id){if(!confirm('Delete review?'))return;await supabase.from('reviews').delete().eq('id',id);loadStore()}
async function updateOrder(o,patch){const res=await supabase.from('orders').update(patch).eq('id',o.id);if(res.error)setNotice(res.error.message);else{setNotice('Order updated.');loadOrders()}}
async function createShipment(e){e.preventDefault();const code='SDU-TRK-'+Math.floor(100000+Math.random()*900000);const payload=Object.assign({},shipForm,{code:code,estimated_delivery:shipForm.estimated_delivery||null,current_location:shipForm.current_location||shipForm.origin,status:'preparing'});const res=await supabase.from('shipments').insert(payload);if(res.error){setNotice(res.error.message);return}setNotice('Shipment created: '+code);setShipForm(emptyShip);loadShipments()}
async function updateShipment(s,patch){const res=await supabase.from('shipments').update(Object.assign({},patch,{updated_at:new Date().toISOString()})).eq('id',s.id);if(res.error)setNotice(res.error.message);else{setNotice('Shipment updated.');loadShipments()}}
async function deleteShipment(id){if(!confirm('Delete shipment?'))return;await supabase.from('shipments').delete().eq('id',id);loadShipments()}
const shipLink=s=>window.location.origin+window.location.pathname+'#track?code='+s.code
const shipMsg=s=>'Hello '+s.customer_name+', your SURON DEAL USA shipment '+s.code+' is '+label(s.status)+'. Track it here: '+shipLink(s)
async function placeOrder(e){e.preventDefault();if(!cart.length)return;setLoading(true);const code='SDU-'+Math.random().toString(36).slice(2,10).toUpperCase();const res=await supabase.from('orders').insert({order_code:code,customer_name:order.name,customer_email:order.email,customer_phone:order.phone,shipping_address:{street:order.address,city:order.city,state:order.state,zip:order.zip,country:'USA'},notes:order.notes,items:cart.map(x=>({product_id:x.id,name:x.name,color:x.color||'',price:x.price,quantity:x.qty})),total:total,status:'new'});setLoading(false);if(res.error){setNotice(res.error.message);return}setCart([]);setCartOpen(false);setNotice('Order received! Your order code is '+code)}
async function searchTrack(code,mail){setTrackResult(null);const res=await supabase.rpc('track_shipment',{p_code:code});if(res.data&&res.data.length){setTrackResult(Object.assign({},res.data[0],{kind:'shipment'}));return}if(mail){const o=await supabase.rpc('track_order',{p_code:code,p_email:mail});if(o.data&&o.data.length){setTrackResult(Object.assign({},o.data[0],{kind:'order'}));return}}setNotice('No shipment found. Check your code.')}
async function trackOrder(e){e.preventDefault();searchTrack(track.code,track.email)}
const states=['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC']
const ytMatch=selected&&selected.video_url?selected.video_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/):null
const yt=ytMatch?ytMatch[1]:null
const stepIdx=trackResult?steps.indexOf(trackResult.status):-1
const mapPlace=trackResult?(trackResult.current_location||trackResult.destination||trackResult.origin||''):''
return <div className="app">
<div className="topline">{settings.announcement} <span>USA SHIPPING · USD PRICING</span></div>
<header className="header"><a className="brand" href="#"><span className="brand-mark">SD</span><span>SURON <b>DEAL USA</b><small>ELECTRIC PERFORMANCE</small></span></a>
<nav className={mobileMenu?'nav show':'nav'}><a href="#shop" onClick={()=>setMobileMenu(false)}>Shop</a><a href="#reviews" onClick={()=>setMobileMenu(false)}>Reviews</a><a href="#track" onClick={()=>setMobileMenu(false)}>Track order</a><a href="#shipping" onClick={()=>setMobileMenu(false)}>Shipping</a></nav>
<div className="head-actions"><button className="icon-btn admin-link" onClick={()=>setAdminOpen(true)}><ShieldCheck size={17}/> Admin</button><button className="cart-btn" onClick={()=>setCartOpen(true)}><ShoppingBag size={18}/> Cart <b>{cart.reduce((s,x)=>s+x.qty,0)}</b></button><button className="icon-btn menu-btn" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button></div></header>
<main>
<section className="hero"><div className="hero-copy"><div className="eyebrow"><span></span> ELECTRIC FREEDOM STARTS HERE</div><h1>BUILT FOR THE<br/><em>OFF-ROAD</em><br/>STATE OF MIND.</h1><p>Explore electric dirt bikes, essential parts and riding accessories.</p><a className="primary" href="#shop">SHOP THE COLLECTION <span>↗</span></a><div className="hero-meta"><div><b>50</b><small>STATE-WIDE<br/>ORDER REQUESTS</small></div><div><b>100%</b><small>ELECTRIC<br/>ADVENTURE</small></div></div></div>
<div className="hero-image"><img src="/hero-bike.png" onError={e=>e.currentTarget.src='https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1600&q=85'} alt="Electric bike"/><div className="image-tag">RIDE BEYOND<br/><b>THE LIMITS</b></div></div></section>
<section className="trust"><div><Bike/><span><b>Electric bikes</b><small>Explore the lineup</small></span></div><div><Wrench/><span><b>Parts & upgrades</b><small>Build your setup</small></span></div><div><Package/><span><b>USA-wide requests</b><small>Delivery confirmed</small></span></div><div><ShieldCheck/><span><b>Order support</b><small>Personal confirmation</small></span></div></section>
<section id="shop" className="section"><div className="section-head"><div><div className="eyebrow">THE COLLECTION</div><h2>FIND YOUR <em>NEXT RIDE.</em></h2></div><p>Browse electric bikes, parts and accessories.</p></div>
<div className="filters">{['All','Bikes','Parts','Accessories'].map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
<div className="products">{visible.length?visible.map(p=><article className="product" key={p.id}><div className="product-photo" onClick={()=>openProduct(p)}><img src={p.image_url} alt={p.name}/>{discount(p)>0?<span className="ribbon sale">-{discount(p)}% SALE</span>:p.featured&&<span className="ribbon">FEATURED</span>}<button className="quick-add" onClick={e=>{e.stopPropagation();add(p,(p.colors||[])[0]||'')}}><Plus/></button></div>
<div className="product-info"><div className="product-type">{p.category}</div><h3 onClick={()=>openProduct(p)}>{p.name}</h3><p>{p.description}</p><div className="product-bottom"><span className="price-wrap"><b>{money(p.price)}</b>{discount(p)>0&&<s>{money(p.compare_at_price)}</s>}</span><button onClick={()=>openProduct(p)}>VIEW <span>→</span></button></div></div></article>):<div className="empty">No products yet.</div>}</div></section>
<section id="reviews" className="section"><div className="section-head"><div><div className="eyebrow">CUSTOMER REVIEWS</div><h2>RIDERS <em>APPROVED.</em></h2></div><p>Real feedback from customers across the USA.</p></div>
<div className="reviews">{reviews.length?reviews.map(r=><article className="review" key={r.id}>{r.image_url&&<img src={r.image_url} alt=""/>}<div className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</div><p>“{r.comment}”</p><b>{r.customer_name}{r.state?', '+r.state:''}</b>{r.verified&&<small className="verified">✓ Verified buyer</small>}</article>):<div className="empty">Reviews coming soon.</div>}</div></section>
<section className="banner"><div><div className="eyebrow">THE SURON DEAL USA STANDARD</div><h2>GEAR UP.<br/><em>GET OUT THERE.</em></h2><p>Build your ride your way.</p></div><div className="banner-stamp">ELECTRIC<br/><b>ONLY</b><span>RIDE YOUR WAY</span></div></section>
<section id="track" className="shipping section"><div className="eyebrow"><Truck size={14}/> SURON DEAL USA TRACKING</div><h2>TRACK YOUR<br/><em>SHIPMENT.</em></h2><p>Enter your tracking code. For website orders, also enter your email.</p>
<form className="track-form" onSubmit={trackOrder}><input required placeholder="Tracking code (SDU-TRK-123456)" value={track.code} onChange={e=>setTrack(Object.assign({},track,{code:e.target.value}))}/><input type="email" placeholder="Email (website orders only)" value={track.email} onChange={e=>setTrack(Object.assign({},track,{email:e.target.value}))}/><button className="primary"><Search size={16}/> TRACK</button></form>
{trackResult&&<div className="track-result"><b>{trackResult.code||trackResult.order_code}</b><span className={trackResult.status==='on_hold'?'status hold':'status'}>{label(trackResult.status)}</span>
{trackResult.status==='on_hold'&&<div className="hold-box">⛔ {trackResult.hold_reason||holdDefault}</div>}
{trackResult.kind==='shipment'&&<div className="track-lines"><div>Customer: <b>{trackResult.customer_name}</b></div>{trackResult.product&&<div>Product: <b>{trackResult.product}</b></div>}{trackResult.origin&&<div>From: <b>{trackResult.origin}</b></div>}{trackResult.destination&&<div>To: <b>{trackResult.destination}</b></div>}<div>📍 Current location: <b>{trackResult.current_location||'—'}</b></div>{trackResult.estimated_delivery&&<div>Estimated delivery: <b>{trackResult.estimated_delivery}</b></div>}
{mapPlace&&<iframe className="track-map" title="Shipment map" loading="lazy" src={'https://maps.google.com/maps?q='+encodeURIComponent(mapPlace)+'&z=7&output=embed'}/>}
<div className="progress">{steps.map((s,i)=><div key={s} className={i<=stepIdx?'done':''}><span>{i<=stepIdx?'✓':'•'}</span><small>{label(s)}</small></div>)}</div></div>}
{trackResult.kind==='order'&&<div className="track-lines"><div>{(trackResult.items||[]).map(i=>i.name+' x'+i.quantity).join(', ')}</div><div>Total: <b>{money(trackResult.total)}</b></div></div>}
</div>}</section>
<section id="shipping" className="shipping section"><div className="eyebrow">ORDER & DELIVERY</div><h2>YOUR ORDER.<br/><em>YOUR NEXT ADVENTURE.</em></h2><p>We confirm availability, shipping and final costs with you before payment.</p></section>
</main>
<footer><a className="brand" href="#"><span className="brand-mark">SD</span><span>SURON <b>DEAL USA</b><small>ELECTRIC PERFORMANCE</small></span></a><div className="footer-links">{settings.email&&<a href={'mailto:'+settings.email}>Email us</a>}{settings.phone&&<a href={'tel:'+settings.phone}>Call us</a>}{settings.whatsapp&&<a href={'https://wa.me/'+settings.whatsapp.replace(/\D/g,'')} target="_blank" rel="noreferrer">WhatsApp</a>}</div><p>© {new Date().getFullYear()} Suron Deal USA.</p><small>Independent retailer. Not affiliated with the Sur-Ron manufacturer.</small></footer>
{notice&&<div className="toast" onClick={()=>setNotice('')}><CheckCircle size={17}/>{notice}<X size={15}/></div>}
{selected&&<div className="overlay center" onClick={()=>setSelected(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="icon-btn modal-x" onClick={()=>setSelected(null)}><X/></button><div className="modal-grid">
<div><div className="modal-photo"><img src={selImg} alt={selected.name}/>{discount(selected)>0&&<span className="ribbon sale">-{discount(selected)}% SALE</span>}</div><div className="thumbs">{gallery(selected).map(u=><img key={u} src={u} className={u===selImg?'on':''} onClick={()=>setSelImg(u)} alt=""/>)}</div>
{yt?<iframe className="video" src={'https://www.youtube.com/embed/'+yt} allowFullScreen title="video"/>:selected.video_url&&<video className="video" src={selected.video_url} controls/>}</div>
<div className="modal-info"><div className="product-type">{selected.category}</div><h2>{selected.name}</h2><div className="price-wrap big"><b>{money(selected.price)}</b>{discount(selected)>0&&<span><s>{money(selected.compare_at_price)}</s><span className="save">Save {money(selected.compare_at_price-selected.price)}</span></span>}</div><p>{selected.description}</p>
{(selected.colors||[]).length>0&&<div><label>Color: <b>{selColor}</b></label><div className="colors">{selected.colors.map(c=><button key={c} className={c===selColor?'on':''} onClick={()=>setSelColor(c)}>{c}</button>)}</div></div>}
<small className="fine">{selected.stock>0?selected.stock+' in stock':'Availability confirmed after order'}</small><button className="primary full-btn" onClick={()=>{add(selected,selColor);setSelected(null);setCartOpen(true)}}>ADD TO CART →</button></div></div></div></div>}
{cartOpen&&<div className="overlay" onClick={()=>setCartOpen(false)}><aside className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Your cart</h2><button className="icon-btn" onClick={()=>setCartOpen(false)}><X/></button></div>
{cart.length===0?<div className="empty">Your cart is empty.</div>:<div><div className="cart-lines">{cart.map(x=><div className="cart-line" key={x.key}><img src={x.image_url} alt=""/><div className="line-info"><b>{x.name}{x.color?' · '+x.color:''}</b><small>{money(x.price)}</small><div className="qty"><button onClick={()=>setCart(cart.map(y=>y.key===x.key?Object.assign({},y,{qty:Math.max(1,y.qty-1)}):y))}><Minus size={13}/></button>{x.qty}<button onClick={()=>setCart(cart.map(y=>y.key===x.key?Object.assign({},y,{qty:y.qty+1}):y))}><Plus size={13}/></button><button className="remove" onClick={()=>setCart(cart.filter(y=>y.key!==x.key))}><Trash2 size={14}/></button></div></div><b>{money(x.price*x.qty)}</b></div>)}</div>
<div className="cart-total"><span>Subtotal</span><b>{money(total)}</b></div>
<form className="order-form" onSubmit={placeOrder}><h3>Delivery details</h3><div className="field-grid">
<label>Full name<input required value={order.name} onChange={e=>setOrder(Object.assign({},order,{name:e.target.value}))}/></label><label>Email<input required type="email" value={order.email} onChange={e=>setOrder(Object.assign({},order,{email:e.target.value}))}/></label>
<label>Phone<input required value={order.phone} onChange={e=>setOrder(Object.assign({},order,{phone:e.target.value}))}/></label><label>Street<input required value={order.address} onChange={e=>setOrder(Object.assign({},order,{address:e.target.value}))}/></label>
<label>City<input required value={order.city} onChange={e=>setOrder(Object.assign({},order,{city:e.target.value}))}/></label><label>State<select required value={order.state} onChange={e=>setOrder(Object.assign({},order,{state:e.target.value}))}><option value="">Select</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
<label>ZIP<input required value={order.zip} onChange={e=>setOrder(Object.assign({},order,{zip:e.target.value}))}/></label><label className="full">Notes<textarea value={order.notes} onChange={e=>setOrder(Object.assign({},order,{notes:e.target.value}))}/></label></div>
<button className="primary full-btn" disabled={loading}>{loading?'SUBMITTING…':'SUBMIT ORDER →'}</button></form></div>}</aside></div>}
{adminOpen&&<div className="overlay" onClick={()=>setAdminOpen(false)}><aside className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Store administration</h2><button className="icon-btn" onClick={()=>setAdminOpen(false)}><X/></button></div>
{!session?<form className="login-form" onSubmit={signIn}><ShieldCheck size={34}/><h3>Admin sign in</h3><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary full-btn" disabled={loading}>SIGN IN</button></form>
:!isAdmin?<div className="login-form"><AlertCircle/><h3>No admin access</h3><button className="secondary" onClick={signOut}>Sign out</button></div>
:<div><div className="admin-welcome"><div><b>Admin verified</b><small>{session.user.email}</small></div><button className="secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></div>
<div className="admin-tabs">{['products','shipments','orders','reviews','settings'].map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
{tab==='shipments'&&<div className="admin-content"><h3>Create shipment</h3><form className="product-form" onSubmit={createShipment}>
<label>Customer name<input required value={shipForm.customer_name} onChange={e=>setShipForm(Object.assign({},shipForm,{customer_name:e.target.value}))}/></label>
<div className="field-grid"><label>WhatsApp phone<input value={shipForm.customer_phone} onChange={e=>setShipForm(Object.assign({},shipForm,{customer_phone:e.target.value}))} placeholder="+1..."/></label>
<label>Email<input type="email" value={shipForm.customer_email} onChange={e=>setShipForm(Object.assign({},shipForm,{customer_email:e.target.value}))}/></label></div>
<label>Product<input value={shipForm.product} onChange={e=>setShipForm(Object.assign({},shipForm,{product:e.target.value}))} placeholder="Sur-Ron Light Bee X"/></label>
<div className="field-grid"><label>From<input value={shipForm.origin} onChange={e=>setShipForm(Object.assign({},shipForm,{origin:e.target.value}))} placeholder="Houston, TX"/></label>
<label>To<input value={shipForm.destination} onChange={e=>setShipForm(Object.assign({},shipForm,{destination:e.target.value}))} placeholder="Miami, FL"/></label>
<label>Current location<input value={shipForm.current_location} onChange={e=>setShipForm(Object.assign({},shipForm,{current_location:e.target.value}))} placeholder="Houston, TX"/></label>
<label>Estimated delivery<input type="date" value={shipForm.estimated_delivery} onChange={e=>setShipForm(Object.assign({},shipForm,{estimated_delivery:e.target.value}))}/></label></div>
<button className="primary full-btn">CREATE TRACKING CODE</button></form>
{shipments.map(s=><div className="order-card" key={s.id}><div><b>{s.code}</b><small>{s.customer_name} · {s.product}</small><small>{s.origin} → {s.destination}</small></div><span className={s.status==='on_hold'?'status hold':'status'}>{label(s.status)}</span>
<label>Status<select value={s.status} onChange={e=>updateShipment(s,{status:e.target.value})}>{steps.concat(['on_hold','cancelled']).map(x=><option key={x} value={x}>{label(x)}</option>)}</select></label>
<label>Current location (moves the map)<input defaultValue={s.current_location||''} id={'loc-'+s.id} placeholder="Dallas, TX"/></label>
<label>Hold reason (leave empty for default message)<input defaultValue={s.hold_reason||''} id={'hold-'+s.id} placeholder={holdDefault}/></label>
<div className="share-row"><button className="secondary" onClick={()=>updateShipment(s,{current_location:document.getElementById('loc-'+s.id).value,hold_reason:document.getElementById('hold-'+s.id).value})}>Save location</button>
{s.status!=='on_hold'?<button className="danger" onClick={()=>updateShipment(s,{status:'on_hold',hold_reason:document.getElementById('hold-'+s.id).value||holdDefault})}>⛔ HOLD</button>:<button className="secondary" onClick={()=>updateShipment(s,{status:'in_transit'})}>▶ Release</button>}
<button className="secondary" onClick={()=>{navigator.clipboard.writeText(shipLink(s));setNotice('Link copied')}}><Copy size={13}/> Copy link</button>
{s.customer_phone&&<a className="secondary" target="_blank" rel="noreferrer" href={'https://wa.me/'+s.customer_phone.replace(/\D/g,'')+'?text='+encodeURIComponent(shipMsg(s))}>WhatsApp</a>}
{s.customer_email&&<a className="secondary" href={'mailto:'+s.customer_email+'?subject='+encodeURIComponent('Track your shipment '+s.code)+'&body='+encodeURIComponent(shipMsg(s))}><Mail size={13}/> Email</a>}
<button className="danger" onClick={()=>deleteShipment(s.id)}>Delete</button></div></div>)}</div>}
{tab==='products'&&<div className="admin-content"><div className="admin-title"><h3>Catalog</h3><button className="secondary" onClick={newProduct}><Plus size={15}/> New</button></div>
<form className="product-form" onSubmit={saveProduct}><h4>{editing?'Edit product':'Add product'}</h4><label>Name<input required value={form.name} onChange={e=>setForm(Object.assign({},form,{name:e.target.value}))}/></label>
<div className="field-grid"><label>Category<select value={form.category} onChange={e=>setForm(Object.assign({},form,{category:e.target.value}))}><option>Bikes</option><option>Parts</option><option>Accessories</option></select></label>
<label>Sale price<input required type="number" step="0.01" value={form.price} onChange={e=>setForm(Object.assign({},form,{price:e.target.value}))}/></label>
<label>Old price<input type="number" step="0.01" value={form.compare_at_price} onChange={e=>setForm(Object.assign({},form,{compare_at_price:e.target.value}))}/></label>
<label>Stock<input type="number" value={form.stock} onChange={e=>setForm(Object.assign({},form,{stock:e.target.value}))}/></label></div>
<label>Description<textarea value={form.description} onChange={e=>setForm(Object.assign({},form,{description:e.target.value}))}/></label>
<label>Colors<input value={form.colors} onChange={e=>setForm(Object.assign({},form,{colors:e.target.value}))} placeholder="Black, Green"/></label>
<label>Video URL<input value={form.video_url} onChange={e=>setForm(Object.assign({},form,{video_url:e.target.value}))}/></label>
<label>Main photo URL<input value={form.image_url} onChange={e=>setForm(Object.assign({},form,{image_url:e.target.value}))}/></label>
<label className="upload"><ImagePlus/> {uploading?'Uploading…':'Upload main photo'}<input type="file" accept="image/*" onChange={e=>upload(e.target.files[0],u=>setForm(f=>Object.assign({},f,{image_url:u})))}/></label>
<label>Extra photos<textarea value={form.images} onChange={e=>setForm(Object.assign({},form,{images:e.target.value}))}/></label>
<label className="upload"><ImagePlus/> Add extra photo<input type="file" accept="image/*" onChange={e=>upload(e.target.files[0],u=>setForm(f=>Object.assign({},f,{images:(f.images?f.images+'\n':'')+u})))}/></label>
{form.image_url&&<img className="preview" src={form.image_url} alt=""/>}
<div className="check-row"><label><input type="checkbox" checked={form.published} onChange={e=>setForm(Object.assign({},form,{published:e.target.checked}))}/> Published</label><label><input type="checkbox" checked={form.featured} onChange={e=>setForm(Object.assign({},form,{featured:e.target.checked}))}/> Featured</label></div>
<button className="primary full-btn">SAVE PRODUCT</button></form>
<div className="admin-list">{products.map(p=><div key={p.id}><img src={p.image_url} alt=""/><span><b>{p.name}</b><small>{money(p.price)} · {p.category}</small></span><button className="secondary" onClick={()=>editProduct(p)}>Edit</button><button className="danger" onClick={()=>deleteProduct(p.id)}>Delete</button></div>)}</div></div>}
{tab==='orders'&&<div className="admin-content"><div className="admin-title"><h3>Orders</h3><button className="secondary" onClick={loadOrders}>Refresh</button></div>
{orders.map(o=><div className="order-card" key={o.id}><div><b>{o.order_code} · {o.customer_name}</b><small>{o.customer_email} · {o.customer_phone}</small><small>{(o.items||[]).map(i=>i.name+' x'+i.quantity).join(', ')}</small></div><b>{money(o.total)}</b>
<label>Status<select defaultValue={o.status} onChange={e=>updateOrder(o,{status:e.target.value})}>{['new','contacted','confirmed','preparing','shipped','in_transit','delivered','cancelled'].map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label></div>)}</div>}
{tab==='reviews'&&<div className="admin-content"><h3>Reviews</h3><form className="product-form" onSubmit={saveReview}>
<div className="field-grid"><label>Name<input required value={reviewForm.customer_name} onChange={e=>setReviewForm(Object.assign({},reviewForm,{customer_name:e.target.value}))}/></label>
<label>State<input value={reviewForm.state} onChange={e=>setReviewForm(Object.assign({},reviewForm,{state:e.target.value}))}/></label>
<label>Stars<select value={reviewForm.rating} onChange={e=>setReviewForm(Object.assign({},reviewForm,{rating:e.target.value}))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n}</option>)}</select></label></div>
<label>Comment<textarea required value={reviewForm.comment} onChange={e=>setReviewForm(Object.assign({},reviewForm,{comment:e.target.value}))}/></label>
<label className="upload"><ImagePlus/> Upload photo<input type="file" accept="image/*" onChange={e=>upload(e.target.files[0],u=>setReviewForm(f=>Object.assign({},f,{image_url:u})))}/></label>
<button className="primary full-btn">ADD REVIEW</button></form>
<div className="admin-list">{reviews.map(r=><div key={r.id}><span><b>{'★'.repeat(r.rating)} {r.customer_name}</b><small>{r.comment}</small></span><button className="danger" onClick={()=>deleteReview(r.id)}>Delete</button></div>)}</div></div>}
{tab==='settings'&&<form className="admin-content product-form" onSubmit={saveSettings}><h3>Store details</h3>
<label>Announcement<input value={settings.announcement||''} onChange={e=>setSettings(Object.assign({},settings,{announcement:e.target.value}))}/></label>
<label>Email<input value={settings.email||''} onChange={e=>setSettings(Object.assign({},settings,{email:e.target.value}))}/></label>
<label>Phone<input value={settings.phone||''} onChange={e=>setSettings(Object.assign({},settings,{phone:e.target.value}))}/></label>
<label>WhatsApp<input value={settings.whatsapp||''} onChange={e=>setSettings(Object.assign({},settings,{whatsapp:e.target.value}))}/></label>
<button className="primary full-btn">SAVE</button></form>}
</div>}</aside></div>}
</div>
}
createRoot(document.getElementById('root')).render(<App/>)
