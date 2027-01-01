import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { ShoppingBag, Menu, X, ShieldCheck, Bike, Wrench, Plus, Minus, Trash2, LogOut, Package, ImagePlus, CheckCircle, AlertCircle, Star, Truck, Search } from 'lucide-react'
import './style.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null
const money = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n || 0))
const demoProducts = [
  {id:'demo-1',name:'Electric Dirt Bike',category:'Bikes',price:4599,compare_at_price:5299,description:'Add your model details in the admin panel.',image_url:'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85',images:[],colors:['Black','Green'],featured:true},
  {id:'demo-2',name:'Performance Parts Kit',category:'Parts',price:249,description:'A sample catalog item.',image_url:'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=85',images:[],colors:[],featured:false}
]
const emptyForm = {name:'',category:'Bikes',price:'',compare_at_price:'',description:'',image_url:'',images:'',colors:'',video_url:'',stock:0,featured:false,published:true}
const discount = p => p.compare_at_price && Number(p.compare_at_price) > Number(p.price) ? Math.round((1 - p.price/p.compare_at_price)*100) : 0
const gallery = p => [...new Set([p.image_url, ...(Array.isArray(p.images)?p.images:[])].filter(Boolean))]
const statusLabel = s => ({new:'Order received',contacted:'Contacted',confirmed:'Confirmed',preparing:'Preparing',shipped:'Shipped',in_transit:'In transit',delivered:'Delivered',cancelled:'Cancelled',fulfilled:'Fulfilled'}[s] || s)

function App(){
  const [configured] = useState(!!supabase)
  const [products,setProducts]=useState([])
  const [reviews,setReviews]=useState([])
  const [settings,setSettings]=useState({store_name:'SURON DEAL USA',email:'',phone:'',whatsapp:'',announcement:'Electric bikes, parts & gear across the USA'})
  const [cart,setCart]=useState(()=>JSON.parse(localStorage.getItem('sdu-cart')||'[]'))
  const [category,setCategory]=useState('All')
  const [cartOpen,setCartOpen]=useState(false)
  const [adminOpen,setAdminOpen]=useState(false)
  const [session,setSession]=useState(null)
  const [isAdmin,setIsAdmin]=useState(false)
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [notice,setNotice]=useState('')
  const [loading,setLoading]=useState(false)
  const [order,setOrder]=useState({name:'',email:'',phone:'',address:'',city:'',state:'',zip:'',notes:''})
  const [editing,setEditing]=useState(null)
  const [form,setForm]=useState(emptyForm)
  const [reviewForm,setReviewForm]=useState({customer_name:'',state:'',rating:5,comment:'',image_url:''})
  const [uploading,setUploading]=useState(false)
  const [orders,setOrders]=useState([])
  const [tab,setTab]=useState('products')
  const [mobileMenu,setMobileMenu]=useState(false)
  const [selected,setSelected]=useState(null)
  const [selImg,setSelImg]=useState('')
  const [selColor,setSelColor]=useState('')
  const [track,setTrack]=useState({code:'',email:''})
  const [trackResult,setTrackResult]=useState(null)

  useEffect(()=>{localStorage.setItem('sdu-cart',JSON.stringify(cart))},[cart])
  useEffect(()=>{
    if(!supabase){setProducts(demoProducts);return}
    loadStore()
    supabase.auth.getSession().then(({data})=>setSession(data.session))
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s))
    return ()=>subscription.unsubscribe()
  },[])
  useEffect(()=>{checkAdmin()},[session])
  useEffect(()=>{if(isAdmin && adminOpen) loadOrders()},[isAdmin,adminOpen])

  async function loadStore(){
    const [{data:p,error:pe},{data:s},{data:r}] = await Promise.all([
      supabase.from('products').select('*').order('created_at',{ascending:false}),
      supabase.from('store_settings').select('*').eq('id',1).maybeSingle(),
      supabase.from('reviews').select('*').order('created_at',{ascending:false}).limit(30)
    ])
    if(pe) setNotice('Could not load products: '+pe.message)
    setProducts(p||[]); setReviews(r||[])
    if(s) setSettings(s)
  }
  async function checkAdmin(){
    if(!supabase||!session){setIsAdmin(false);return}
    const {data,error}=await supabase.rpc('is_store_admin')
    setIsAdmin(!error && data===true)
  }
  async function loadOrders(){
    const {data,error}=await supabase.from('orders').select('*').order('created_at',{ascending:false}).limit(100)
    if(error) setNotice(error.message); else setOrders(data||[])
  }
  const total=useMemo(()=>cart.reduce((s,x)=>s+x.price*x.qty,0),[cart])
  const categories=['All','Bikes','Parts','Accessories']
  const visible=products.filter(p=>category==='All'||p.category===category)

  function add(p,color=''){
    const key=p.id+'|'+color
    setCart(old=>{const f=old.find(x=>x.key===key);return f?old.map(x=>x.key===key?{...x,qty:x.qty+1}:x):[...old,{key,id:p.id,name:p.name,price:p.price,image_url:p.image_url,color,qty:1}]})
    setNotice('Added to cart')
  }
  function openProduct(p){setSelected(p);setSelImg(gallery(p)[0]||'');setSelColor((p.colors||[])[0]||'')}
  const changeQty=(key,d)=>setCart(old=>old.map(x=>x.key===key?{...x,qty:Math.max(1,x.qty+d)}:x))
  const remove=key=>setCart(old=>old.filter(x=>x.key!==key))

  async function signIn(e){e.preventDefault();setLoading(true);const {error}=await supabase.auth.signInWithPassword({email,password});setLoading(false);setNotice(error?error.message:'Signed in.')}
  async function signOut(){await supabase.auth.signOut();setIsAdmin(false);setNotice('Signed out.')}
  function newProduct(){setEditing(null);setForm(emptyForm)}
  function editProduct(p){setEditing(p.id);setForm({...emptyForm,...p,price:String(p.price),compare_at_price:p.compare_at_price||'',images:(p.images||[]).join('\n'),colors:(p.colors||[]).join(', ')})}

  async function upload(file,cb){
    if(!file||!supabase||!session)return
    setUploading(true)
    const path=`${crypto.randomUUID()}.${file.name.split('.').pop()}`
    const {error}=await supabase.storage.from('product-images').upload(path,file)
    if(error) setNotice(error.message)
    else{const {data}=supabase.storage.from('product-images').getPublicUrl(path);cb(data.publicUrl);setNotice('Photo uploaded.')}
    setUploading(false)
  }
  async function saveProduct(e){
    e.preventDefault()
    const payload={name:form.name,category:form.category,price:Number(form.price),compare_at_price:form.compare_at_price?Number(form.compare_at_price):null,description:form.description,image_url:form.image_url,images:form.images.split('\n').map(x=>x.trim()).filter(Boolean),colors:form.colors.split(',').map(x=>x.trim()).filter(Boolean),video_url:form.video_url||'',stock:Number(form.stock||0),featured:!!form.featured,published:!!form.published}
    const r=editing?await supabase.from('products').update(payload).eq('id',editing):await supabase.from('products').insert(payload)
    if(r.error){setNotice(r.error.message);return}
    setNotice('Product saved.');newProduct();loadStore()
  }
  async function deleteProduct(id){if(!confirm('Delete this product?'))return;const {error}=await supabase.from('products').delete().eq('id',id);setNotice(error?error.message:'Product deleted.');loadStore()}
  async function saveSettings(e){e.preventDefault();const {error}=await supabase.from('store_settings').upsert({...settings,id:1});setNotice(error?error.message:'Store details saved.')}
  async function saveReview(e){
    e.preventDefault()
    const {error}=await supabase.from('reviews').insert({...reviewForm,rating:Number(reviewForm.rating)})
    if(error){setNotice(error.message);return}
    setNotice('Review saved.');setReviewForm({customer_name:'',state:'',rating:5,comment:'',image_url:''});loadStore()
  }
  async function deleteReview(id){if(!confirm('Delete review?'))return;await supabase.from('reviews').delete().eq('id',id);loadStore()}
  async function updateOrder(o,patch){
    const {error}=await supabase.from('orders').update(patch).eq('id',o.id)
    if(error) setNotice(error.message); else {setNotice('Order updated.');loadOrders()}
  }
  async function placeOrder(e){
    e.preventDefault(); if(!cart.length)return
    if(!supabase){setNotice('Connect Supabase before accepting orders.');return}
    setLoading(true)
    const code='SDU-'+Math.random().toString(36).slice(2,10).toUpperCase()
    const payload={order_code:code,customer_name:order.name,customer_email:order.email,customer_phone:order.phone,shipping_address:{street:order.address,city:order.city,state:order.state,zip:order.zip,country:'USA'},notes:order.notes,items:cart.map(x=>({product_id:x.id,name:x.name,color:x.color||'',price:x.price,quantity:x.qty})),total,status:'new'}
    const {error}=await supabase.from('orders').insert(payload)
    setLoading(false)
    if(error){setNotice('Order could not be submitted: '+error.message);return}
    setCart([]);setOrder({name:'',email:'',phone:'',address:'',city:'',state:'',zip:'',notes:''});setCartOpen(false)
    setNotice('Order received! Your order code is '+code+'. Save it to track your order.')
  }
  async function trackOrder(e){
    e.preventDefault(); setTrackResult(null)
    const {data,error}=await supabase.rpc('track_order',{p_code:track.code,p_email:track.email})
    if(error||!data?.length){setNotice('No order found. Check your code and email.');return}
    setTrackResult(data[0])
  }
  const states=['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC']
  const yt = selected?.video_url?.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/)?.[1]

  return <div className="app">
    <div className="topline">{settings.announcement} <span>USA SHIPPING · USD PRICING</span></div>
    <header className="header">
      <a className="brand" href="#"><span className="brand-mark">SD</span><span>SURON <b>DEAL USA</b><small>ELECTRIC PERFORMANCE</small></span></a>
      <nav className={mobileMenu?'nav show':'nav'}><a href="#shop" onClick={()=>setMobileMenu(false)}>Shop</a><a href="#reviews" onClick={()=>setMobileMenu(false)}>Reviews</a><a href="#track" onClick={()=>setMobileMenu(false)}>Track order</a><a href="#shipping" onClick={()=>setMobileMenu(false)}>Shipping</a></nav>
      <div className="head-actions"><button className="icon-btn admin-link" onClick={()=>setAdminOpen(true)}><ShieldCheck size={17}/> Admin</button><button className="cart-btn" onClick={()=>setCartOpen(true)}><ShoppingBag size={18}/> Cart <b>{cart.reduce((s,x)=>s+x.qty,0)}</b></button><button className="icon-btn menu-btn" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button></div>
    </header>
    <main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span></span> ELECTRIC FREEDOM STARTS HERE</div><h1>BUILT FOR THE<br/><em>OFF-ROAD</em><br/>STATE OF MIND.</h1><p>Explore electric dirt bikes, essential parts and riding accessories. Your next ride starts here.</p><a className="primary" href="#shop">SHOP THE COLLECTION <span>↗</span></a><div className="hero-meta"><div><b>50</b><small>STATE-WIDE<br/>ORDER REQUESTS</small></div><div><b>100%</b><small>ELECTRIC<br/>ADVENTURE</small></div></div></div>
        <div className="hero-image"><img src="/hero-bike.png" onError={e=>e.currentTarget.src='https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1600&q=85'} alt="Electric off-road motorcycle"/><div className="image-tag">RIDE BEYOND<br/><b>THE LIMITS</b></div></div>
      </section>
      <section className="trust"><div><Bike/><span><b>Electric bikes</b><small>Explore the lineup</small></span></div><div><Wrench/><span><b>Parts & upgrades</b><small>Build your setup</small></span></div><div><Package/><span><b>USA-wide requests</b><small>Delivery confirmed</small></span></div><div><ShieldCheck/><span><b>Order support</b><small>Personal confirmation</small></span></div></section>

      <section id="shop" className="section"><div className="section-head"><div><div className="eyebrow">THE COLLECTION</div><h2>FIND YOUR <em>NEXT RIDE.</em></h2></div><p>Browse electric bikes, parts and accessories. Availability and shipping are confirmed after your order request.</p></div>
        <div className="filters">{categories.map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        {!configured&&<div className="setup-note"><AlertCircle size={18}/> Preview mode: connect Supabase to activate the live store.</div>}
        <div className="products">{visible.length?visible.map(p=><article className="product" key={p.id}>
          <div className="product-photo" onClick={()=>openProduct(p)}><img src={p.image_url} alt={p.name}/>{discount(p)>0?<span className="ribbon sale">-{discount(p)}% SALE</span>:p.featured&&<span className="ribbon">FEATURED</span>}<button className="quick-add" onClick={e=>{e.stopPropagation();add(p,(p.colors||[])[0]||'')}}><Plus/></button></div>
          <div className="product-info"><div className="product-type">{p.category}</div><h3 onClick={()=>openProduct(p)}>{p.name}</h3><p>{p.description}</p>
          <div className="product-bottom"><span className="price-wrap"><b>{money(p.price)}</b>{discount(p)>0&&<s>{money(p.compare_at_price)}</s>}</span><button onClick={()=>openProduct(p)}>VIEW <span>→</span></button></div></div>
        </article>):<div className="empty">No products in this category yet.</div>}</div>
      </section>

      <section id="reviews" className="section reviews-sec"><div className="section-head"><div><div className="eyebrow">CUSTOMER REVIEWS</div><h2>RIDERS <em>APPROVED.</em></h2></div><p>Real feedback from customers across the USA.</p></div>
        <div className="reviews">{reviews.length?reviews.map(r=><article className="review" key={r.id}>{r.image_url&&<img src={r.image_url} alt=""/>}<div className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</div><p>“{r.comment}”</p><b>{r.customer_name}{r.state?', '+r.state:''}</b>{r.verified&&<small className="verified">✓ Verified buyer</small>}</article>):<div className="empty">Reviews coming soon.</div>}</div>
      </section>

      <section id="about" className="banner"><div><div className="eyebrow">THE SURON DEAL USA STANDARD</div><h2>GEAR UP.<br/><em>GET OUT THERE.</em></h2><p>From complete electric bikes to the parts that keep you moving, build your ride your way.</p></div><div className="banner-stamp">ELECTRIC<br/><b>ONLY</b><span>RIDE YOUR WAY</span></div></section>

      <section id="track" className="shipping section"><div className="eyebrow"><Truck size={14}/> TRACK YOUR ORDER</div><h2>WHERE IS<br/><em>MY ORDER?</em></h2><p>Enter the order code you received and the email used for your order.</p>
        <form className="track-form" onSubmit={trackOrder}><input required placeholder="Order code (SDU-XXXXXXXX)" value={track.code} onChange={e=>setTrack({...track,code:e.target.value})}/><input required type="email" placeholder="Your email" value={track.email} onChange={e=>setTrack({...track,email:e.target.value})}/><button className="primary"><Search size={16}/> TRACK</button></form>
        {trackResult&&<div className="track-result"><b>{trackResult.order_code}</b><span className="status">{statusLabel(trackResult.status)}</span><small>{(trackResult.items||[]).map(i=>i.name+' x'+i.quantity).join(', ')}</small><small>Total: {money(trackResult.total)}</small>{trackResult.tracking_number&&<small>Carrier: {trackResult.carrier} · Tracking: {trackResult.tracking_number}</small>}</div>}
      </section>

      <section id="shipping" className="shipping section"><div className="eyebrow">ORDER & DELIVERY</div><h2>YOUR ORDER.<br/><em>YOUR NEXT ADVENTURE.</em></h2><p>Submit your cart and delivery details. We review availability, shipping and final delivery costs with you before payment.</p></section>
    </main>
    <footer><a className="brand" href="#"><span className="brand-mark">SD</span><span>SURON <b>DEAL USA</b><small>ELECTRIC PERFORMANCE</small></span></a><div className="footer-links">{settings.email&&<a href={`mailto:${settings.email}`}>Email us</a>}{settings.phone&&<a href={`tel:${settings.phone}`}>Call us</a>}{settings.whatsapp&&<a href={`https://wa.me/${settings.whatsapp.replace(/\D/g,'')}`} target="_blank" rel="noreferrer">WhatsApp</a>}</div><p>© {new Date().getFullYear()} Suron Deal USA. All rights reserved.</p><small>Independent retailer. Not affiliated with or endorsed by the Sur-Ron manufacturer.</small></footer>

    {notice&&<div className="toast" onClick={()=>setNotice('')}><CheckCircle size={17}/>{notice}<X size={15}/></div>}

    {selected&&<div className="overlay center" onClick={()=>setSelected(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="icon-btn modal-x" onClick={()=>setSelected(null)}><X/></button>
      <div className="modal-grid"><div><div className="modal-photo"><img src={selImg} alt={selected.name}/>{discount(selected)>0&&<span className="ribbon sale">-{discount(selected)}% SALE</span>}</div>
      <div className="thumbs">{gallery(selected).map(u=><img key={u} src={u} className={u===selImg?'on':''} onClick={()=>setSelImg(u)} alt=""/>)}</div>
      {yt?<iframe className="video" src={`https://www.youtube.com/embed/${yt}`} allowFullScreen title="Product video"/>:selected.video_url&&<video className="video" src={selected.video_url} controls/>}</div>
      <div className="modal-info"><div className="product-type">{selected.category}</div><h2>{selected.name}</h2>
      <div className="price-wrap big"><b>{money(selected.price)}</b>{discount(selected)>0&&<><s>{money(selected.compare_at_price)}</s><span className="save">Save {money(selected.compare_at_price-selected.price)}</span></>}</div>
      <p>{selected.description}</p>
      {(selected.colors||[]).length>0&&<><label>Color: <b>{selColor}</b></label><div className="colors">{selected.colors.map(c=><button key={c} className={c===selColor?'on':''} onClick={()=>setSelColor(c)}>{c}</button>)}</div></>}
      <small className="fine">{selected.stock>0?selected.stock+' in stock':'Availability confirmed after order'}</small>
      <button className="primary full-btn" onClick={()=>{add(selected,selColor);setSelected(null);setCartOpen(true)}}>ADD TO CART →</button></div></div>
    </div></div>}

    {cartOpen&&<div className="overlay" onClick={()=>setCartOpen(false)}><aside className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Your cart <small>({cart.length} items)</small></h2><button className="icon-btn" onClick={()=>setCartOpen(false)}><X/></button></div>
    {cart.length===0?<div className="empty">Your cart is empty.</div>:<><div className="cart-lines">{cart.map(x=><div className="cart-line" key={x.key}><img src={x.image_url} alt=""/><div className="line-info"><b>{x.name}{x.color?' · '+x.color:''}</b><small>{money(x.price)}</small><div className="qty"><button onClick={()=>changeQty(x.key,-1)}><Minus size={13}/></button>{x.qty}<button onClick={()=>changeQty(x.key,1)}><Plus size={13}/></button><button className="remove" onClick={()=>remove(x.key)}><Trash2 size={14}/></button></div></div><b>{money(x.price*x.qty)}</b></div>)}</div>
    <div className="cart-total"><span>Estimated subtotal</span><b>{money(total)}</b></div><p className="fine">Shipping and taxes confirmed by our team. No payment taken now. You will receive an order code to track your order.</p>
    <form className="order-form" onSubmit={placeOrder}><h3>Delivery & contact details</h3><div className="field-grid">
      <label>Full name<input required value={order.name} onChange={e=>setOrder({...order,name:e.target.value})}/></label>
      <label>Email<input required type="email" value={order.email} onChange={e=>setOrder({...order,email:e.target.value})}/></label>
      <label>Phone<input required value={order.phone} onChange={e=>setOrder({...order,phone:e.target.value})}/></label>
      <label>Street address<input required value={order.address} onChange={e=>setOrder({...order,address:e.target.value})}/></label>
      <label>City<input required value={order.city} onChange={e=>setOrder({...order,city:e.target.value})}/></label>
      <label>State<select required value={order.state} onChange={e=>setOrder({...order,state:e.target.value})}><option value="">Select state</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>ZIP code<input required value={order.zip} onChange={e=>setOrder({...order,zip:e.target.value})}/></label>
      <label className="full">Notes<textarea value={order.notes} onChange={e=>setOrder({...order,notes:e.target.value})}/></label></div>
      <button className="primary full-btn" disabled={loading}>{loading?'SUBMITTING…':'SUBMIT ORDER REQUEST →'}</button></form></>}</aside></div>}

    {adminOpen&&<div className="overlay" onClick={()=>setAdminOpen(false)}><aside className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Store administration</h2><button className="icon-btn" onClick={()=>setAdminOpen(false)}><X/></button></div>
    {!supabase?<div className="setup-note">Supabase is not configured.</div>
    :!session?<form className="login-form" onSubmit={signIn}><ShieldCheck size={34}/><h3>Administrator sign in</h3><p>Only authorized administrators can access this area.</p><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary full-btn" disabled={loading}>{loading?'SIGNING IN…':'SIGN IN SECURELY'}</button></form>
    :!isAdmin?<div className="login-form"><AlertCircle/><h3>Admin access not granted</h3><p>Add this account UUID to admin_users in Supabase.</p><button className="secondary" onClick={signOut}>Sign out</button></div>
    :<><div className="admin-welcome"><div><b>Admin access verified</b><small>{session.user.email}</small></div><button className="secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></div>
      <div className="admin-tabs">{['products','orders','reviews','settings'].map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>

      {tab==='products'&&<div className="admin-content"><div className="admin-title"><h3>Catalog</h3><button className="secondary" onClick={newProduct}><Plus size={15}/> New product</button></div>
        <form className="product-form" onSubmit={saveProduct}><h4>{editing?'Edit product':'Add a product'}</h4>
        <label>Product name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <div className="field-grid"><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>Bikes</option><option>Parts</option><option>Accessories</option></select></label>
        <label>Sale price (USD)<input required type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label>
        <label>Old price / before discount<input type="number" min="0" step="0.01" value={form.compare_at_price} onChange={e=>setForm({...form,compare_at_price:e.target.value})} placeholder="Leave empty = no sale"/></label>
        <label>Stock<input type="number" min="0" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label></div>
        <label>Description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        <label>Colors (separated by commas)<input value={form.colors} onChange={e=>setForm({...form,colors:e.target.value})} placeholder="Black, Green, Blue"/></label>
        <label>Video URL (YouTube or mp4)<input value={form.video_url} onChange={e=>setForm({...form,video_url:e.target.value})}/></label>
        <label>Main photo URL<input value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})}/></label>
        <label className="upload"><ImagePlus/> {uploading?'Uploading…':'Upload main photo'}<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],u=>setForm(f=>({...f,image_url:u})))}/></label>
        <label>Extra photos (one URL per line)<textarea value={form.images} onChange={e=>setForm({...form,images:e.target.value})}/></label>
        <label className="upload"><ImagePlus/> Add extra photo<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],u=>setForm(f=>({...f,images:(f.images?f.images+'\n':'')+u})))}/></label>
        {form.image_url&&<img className="preview" src={form.image_url} alt=""/>}
        <div className="check-row"><label><input type="checkbox" checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})}/> Published</label><label><input type="checkbox" checked={form.featured} onChange={e=>setForm({...form,featured:e.target.checked})}/> Featured</label></div>
        <button className="primary full-btn">SAVE PRODUCT</button>{editing&&<button type="button" className="secondary full-btn" onClick={newProduct}>CANCEL EDIT</button>}</form>
        <div className="admin-list">{products.map(p=><div key={p.id}><img src={p.image_url} alt=""/><span><b>{p.name}</b><small>{money(p.price)}{discount(p)>0?' · -'+discount(p)+'%':''} · {p.category}</small></span><button className="secondary" onClick={()=>editProduct(p)}>Edit</button><button className="danger" onClick={()=>deleteProduct(p.id)}>Delete</button></div>)}</div></div>}

      {tab==='orders'&&<div className="admin-content"><div className="admin-title"><h3>Orders</h3><button className="secondary" onClick={loadOrders}>Refresh</button></div>
        {orders.length?orders.map(o=><div className="order-card" key={o.id}><div><b>{o.order_code||''} · {o.customer_name}</b><small>{o.customer_email} · {o.customer_phone}</small><small>{o.shipping_address?.street}, {o.shipping_address?.city}, {o.shipping_address?.state} {o.shipping_address?.zip}</small><small>{(o.items||[]).map(i=>i.name+(i.color?' ('+i.color+')':'')+' x'+i.quantity).join(', ')}</small></div><b>{money(o.total)}</b>
        <label>Status<select defaultValue={o.status} onChange={e=>updateOrder(o,{status:e.target.value})}>{['new','contacted','confirmed','preparing','shipped','in_transit','delivered','cancelled'].map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select></label>
        <div className="field-grid"><label>Carrier<input defaultValue={o.carrier||''} placeholder="UPS, FedEx…" id={'c-'+o.id}/></label><label>Tracking number<input defaultValue={o.tracking_number||''} id={'t-'+o.id}/></label></div>
        <button className="secondary" onClick={()=>updateOrder(o,{carrier:document.getElementById('c-'+o.id).value,tracking_number:document.getElementById('t-'+o.id).value})}>Save tracking</button>
        <small>{new Date(o.created_at).toLocaleString()}</small></div>):<p className="fine">No orders yet.</p>}</div>}

      {tab==='reviews'&&<div className="admin-content"><h3>Customer reviews</h3>
        <form className="product-form" onSubmit={saveReview}><div className="field-grid"><label>Customer name<input required value={reviewForm.customer_name} onChange={e=>setReviewForm({...reviewForm,customer_name:e.target.value})}/></label>
        <label>State<input value={reviewForm.state} onChange={e=>setReviewForm({...reviewForm,state:e.target.value})} placeholder="Texas"/></label>
        <label>Stars<select value={reviewForm.rating} onChange={e=>setReviewForm({...reviewForm,rating:e.target.value})}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label></div>
        <label>Comment<textarea required value={reviewForm.comment} onChange={e=>setReviewForm({...reviewForm,comment:e.target.value})}/></label>
        <label>Photo URL<input value={reviewForm.image_url} onChange={e=>setReviewForm({...reviewForm,image_url:e.target.value})}/></label>
        <label className="upload"><ImagePlus/> Upload customer photo<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],u=>setReviewForm(f=>({...f,image_url:u})))}/></label>
        <button className="primary full-btn">ADD REVIEW</button></form>
        <div className="admin-list">{reviews.map(r=><div key={r.id}><span><b>{'★'.repeat(r.rating)} {r.customer_name}</b><small>{r.comment}</small></span><button className="danger" onClick={()=>deleteReview(r.id)}>Delete</button></div>)}</div></div>}

      {tab==='settings'&&<form className="admin-content product-form" onSubmit={saveSettings}><h3>Store contact details</h3>
        <label>Store name<input value={settings.store_name||''} onChange={e=>setSettings({...settings,store_name:e.target.value})}/></label>
        <label>Announcement bar<input value={settings.announcement||''} onChange={e=>setSettings({...settings,announcement:e.target.value})}/></label>
        <label>Customer email<input type="email" value={settings.email||''} onChange={e=>setSettings({...settings,email:e.target.value})}/></label>
        <label>Phone<input value={settings.phone||''} onChange={e=>setSettings({...settings,phone:e.target.value})}/></label>
        <label>WhatsApp number<input value={settings.whatsapp||''} onChange={e=>setSettings({...settings,whatsapp:e.target.value})}/></label>
        <button className="primary full-btn">SAVE STORE DETAILS</button></form>}
    </>}</aside></div>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)