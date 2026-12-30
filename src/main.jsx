import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { ShoppingBag, Menu, X, ShieldCheck, Bike, Wrench, Plus, Minus, Trash2, LogIn, LogOut, Package, Settings, ImagePlus, CheckCircle, AlertCircle } from 'lucide-react'
import './style.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null
const money = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(n || 0))
const demoProducts = [
  {id:'demo-1',name:'Electric Dirt Bike',category:'Bikes',price:4599,description:'Add your model details, specifications and availability in the admin panel.',image_url:'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85',featured:true},
  {id:'demo-2',name:'Performance Parts Kit',category:'Parts',price:249,description:'A sample catalog item. Replace the photo, price and description before launch.',image_url:'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=85',featured:false},
  {id:'demo-3',name:'Riding Gear Bundle',category:'Accessories',price:179,description:'A sample accessory listing ready for your own product details.',image_url:'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85',featured:false}
]
function App(){
  const [configured,setConfigured]=useState(!!supabase)
  const [products,setProducts]=useState([])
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
  const [form,setForm]=useState({name:'',category:'Bikes',price:'',description:'',image_url:'',stock:0,featured:false,published:true})
  const [uploading,setUploading]=useState(false)
  const [orders,setOrders]=useState([])
  const [tab,setTab]=useState('products')
  const [mobileMenu,setMobileMenu]=useState(false)

  useEffect(()=>{localStorage.setItem('sdu-cart',JSON.stringify(cart))},[cart])
  useEffect(()=>{
    if(!supabase){setProducts(demoProducts);return}
    loadStore()
    supabase.auth.getSession().then(({data})=>setSession(data.session))
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s))
    return ()=>subscription.unsubscribe()
  },[])
  useEffect(()=>{checkAdmin()},[session])
  useEffect(()=>{if(isAdmin && adminOpen) loadOrders()},[isAdmin,adminOpen])
  async function loadStore(){
    const [{data:p,error:pe},{data:s}] = await Promise.all([
      supabase.from('products').select('*').order('created_at',{ascending:false}),
      supabase.from('store_settings').select('*').eq('id',1).maybeSingle()
    ])
    if(pe) setNotice('Could not load products: '+pe.message)
    setProducts(p||[])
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
  const visible=products.filter(p=>(category==='All'||p.category===category))
  function add(p){setCart(old=>{const found=old.find(x=>x.id===p.id);return found?old.map(x=>x.id===p.id?{...x,qty:x.qty+1}:x):[...old,{...p,qty:1}]});setNotice('Added to cart')}
  function changeQty(id,delta){setCart(old=>old.map(x=>x.id===id?{...x,qty:Math.max(1,x.qty+delta)}:x))}
  function remove(id){setCart(old=>old.filter(x=>x.id!==id))}
  async function signIn(e){e.preventDefault();if(!supabase)return;setLoading(true);const {error}=await supabase.auth.signInWithPassword({email,password});setLoading(false);setNotice(error?error.message:'Signed in.');}
  async function signOut(){await supabase.auth.signOut();setIsAdmin(false);setNotice('Signed out.')}
  function newProduct(){setEditing(null);setForm({name:'',category:'Bikes',price:'',description:'',image_url:'',stock:0,featured:false,published:true})}
  function editProduct(p){setEditing(p.id);setForm({...p,price:String(p.price),stock:p.stock??0});}
  async function uploadImage(file){
    if(!file||!supabase||!session)return
    setUploading(true)
    const ext=file.name.split('.').pop()
    const path=`${crypto.randomUUID()}.${ext}`
    const {error}=await supabase.storage.from('product-images').upload(path,file,{upsert:false})
    if(error){setNotice(error.message)}else{
      const {data}=supabase.storage.from('product-images').getPublicUrl(path)
      setForm(f=>({...f,image_url:data.publicUrl}));setNotice('Photo uploaded.')
    }
    setUploading(false)
  }
  async function saveProduct(e){
    e.preventDefault();if(!supabase)return
    const payload={name:form.name,category:form.category,price:Number(form.price),description:form.description,image_url:form.image_url,stock:Number(form.stock||0),featured:!!form.featured,published:!!form.published}
    const result=editing?await supabase.from('products').update(payload).eq('id',editing):await supabase.from('products').insert(payload)
    if(result.error){setNotice(result.error.message);return}
    setNotice('Product saved.');newProduct();await loadStore()
  }
  async function deleteProduct(id){if(!confirm('Delete this product?'))return;const {error}=await supabase.from('products').delete().eq('id',id);setNotice(error?error.message:'Product deleted.');await loadStore()}
  async function saveSettings(e){e.preventDefault();const {error}=await supabase.from('store_settings').upsert({...settings,id:1});setNotice(error?error.message:'Store contact settings saved.')}
  async function placeOrder(e){
    e.preventDefault()
    if(!cart.length)return
    if(!supabase){setNotice('Connect the Supabase project before accepting live orders.');return}
    setLoading(true)
    const payload={customer_name:order.name,customer_email:order.email,customer_phone:order.phone,shipping_address:{street:order.address,city:order.city,state:order.state,zip:order.zip,country:'USA'},notes:order.notes,items:cart.map(x=>({product_id:x.id,name:x.name,price:x.price,quantity:x.qty})),total,status:'new'}
    const {error}=await supabase.from('orders').insert(payload)
    setLoading(false)
    if(error){setNotice('Order could not be submitted: '+error.message);return}
    setCart([]);setOrder({name:'',email:'',phone:'',address:'',city:'',state:'',zip:'',notes:''});setNotice('Order received! We will contact you to confirm availability and delivery.');setCartOpen(false)
  }
  const states=['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC']
  return <div className="app">
    <div className="topline">{settings.announcement||'Electric bikes, parts & gear across the USA'} <span>USA SHIPPING · USD PRICING</span></div>
    <header className="header">
      <a className="brand" href="#"><span className="brand-mark">SD</span><span>SURON <b>DEAL USA</b><small>ELECTRIC PERFORMANCE</small></span></a>
      <nav className={mobileMenu?'nav show':'nav'}><a href="#shop" onClick={()=>setMobileMenu(false)}>Shop</a><a href="#about" onClick={()=>setMobileMenu(false)}>About</a><a href="#shipping" onClick={()=>setMobileMenu(false)}>Shipping</a></nav>
      <div className="head-actions"><button className="icon-btn admin-link" onClick={()=>setAdminOpen(true)}><ShieldCheck size={17}/> Admin</button><button className="cart-btn" onClick={()=>setCartOpen(true)}><ShoppingBag size={18}/> Cart <b>{cart.reduce((s,x)=>s+x.qty,0)}</b></button><button className="icon-btn menu-btn" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button></div>
    </header>
    <main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span></span> ELECTRIC FREEDOM STARTS HERE</div><h1>BUILT FOR THE<br/><em>OFF-ROAD</em><br/>STATE OF MIND.</h1><p>Explore electric dirt bikes, essential parts and riding accessories. Your next ride starts here.</p><a className="primary" href="#shop">SHOP THE COLLECTION <span>↗</span></a><div className="hero-meta"><div><b>50</b><small>STATE-WIDE<br/>ORDER REQUESTS</small></div><div><b>100%</b><small>ELECTRIC<br/>ADVENTURE</small></div></div></div>
        <div className="hero-image"><img src="/hero-bike.png" onError={e=>e.currentTarget.src='https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1600&q=85'} alt="Electric off-road motorcycle"/><div className="image-tag">RIDE BEYOND<br/><b>THE LIMITS</b></div></div>
      </section>
      <section className="trust"><div><Bike/><span><b>Electric bikes</b><small>Explore the lineup</small></span></div><div><Wrench/><span><b>Parts & upgrades</b><small>Build your setup</small></span></div><div><Package/><span><b>USA-wide requests</b><small>Delivery details confirmed</small></span></div><div><ShieldCheck/><span><b>Order support</b><small>Personal confirmation</small></span></div></section>
      <section id="shop" className="shop section"><div className="section-head"><div><div className="eyebrow">THE COLLECTION</div><h2>FIND YOUR <em>NEXT RIDE.</em></h2></div><p>Browse electric bikes, parts and accessories. Product availability and shipping are confirmed after you submit an order request.</p></div>
        <div className="filters">{categories.map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        {!configured&&<div className="setup-note"><AlertCircle size={18}/> Preview mode: connect Supabase to activate live catalog, admin tools and orders.</div>}
        <div className="products">{visible.length?visible.map(p=><article className="product" key={p.id}><div className="product-photo"><img src={p.image_url||'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80'} alt={p.name}/>{p.featured&&<span className="ribbon">FEATURED</span>}<button className="quick-add" onClick={()=>add(p)}><Plus/></button></div><div className="product-info"><div className="product-type">{p.category}</div><h3>{p.name}</h3><p>{p.description}</p><div className="product-bottom"><b>{money(p.price)}</b><button onClick={()=>add(p)}>ADD TO CART <span>+</span></button></div></div></article>):<div className="empty">No products in this category yet.</div>}</div>
      </section>
      <section id="about" className="banner"><div><div className="eyebrow">THE SURON DEAL USA STANDARD</div><h2>GEAR UP.<br/><em>GET OUT THERE.</em></h2><p>From complete electric bikes to the parts that keep you moving, build your ride your way.</p></div><div className="banner-stamp">ELECTRIC<br/><b>ONLY</b><span>RIDE YOUR WAY</span></div></section>
      <section id="shipping" className="shipping section"><div className="eyebrow">ORDER & DELIVERY</div><h2>YOUR ORDER.<br/><em>YOUR NEXT ADVENTURE.</em></h2><p>Submit your cart and delivery details. We will review availability, shipping eligibility and final delivery costs with you before payment. No payment is collected on this website yet.</p></section>
    </main>
    <footer><a className="brand" href="#"><span className="brand-mark">SD</span><span>SURON <b>DEAL USA</b><small>ELECTRIC PERFORMANCE</small></span></a><div className="footer-links">{settings.email&&<a href={`mailto:${settings.email}`}>Email us</a>}{settings.phone&&<a href={`tel:${settings.phone}`}>Call us</a>}{settings.whatsapp&&<a href={`https://wa.me/${settings.whatsapp.replace(/\\D/g,'')}`} target="_blank" rel="noreferrer">WhatsApp</a>}</div><p>© {new Date().getFullYear()} Suron Deal USA. All rights reserved.</p><small>Independent retailer. Not affiliated with or endorsed by the Sur-Ron manufacturer. Product names and trademarks belong to their respective owners.</small></footer>
    {notice&&<div className="toast" onClick={()=>setNotice('')}><CheckCircle size={17}/>{notice}<X size={15}/></div>}
    {cartOpen&&<div className="overlay" onClick={()=>setCartOpen(false)}><aside className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Your cart <small>({cart.length} items)</small></h2><button className="icon-btn" onClick={()=>setCartOpen(false)}><X/></button></div>{cart.length===0?<div className="empty">Your cart is empty.</div>:<><div className="cart-lines">{cart.map(x=><div className="cart-line" key={x.id}><img src={x.image_url} alt=""/><div className="line-info"><b>{x.name}</b><small>{money(x.price)}</small><div className="qty"><button onClick={()=>changeQty(x.id,-1)}><Minus size={13}/></button>{x.qty}<button onClick={()=>changeQty(x.id,1)}><Plus size={13}/></button><button className="remove" onClick={()=>remove(x.id)}><Trash2 size={14}/></button></div></div><b>{money(x.price*x.qty)}</b></div>)}</div><div className="cart-total"><span>Estimated subtotal</span><b>{money(total)}</b></div><p className="fine">Shipping, taxes and final availability are confirmed by our team. No payment is taken now.</p><form className="order-form" onSubmit={placeOrder}><h3>Delivery & contact details</h3><div className="field-grid"><label>Full name<input required value={order.name} onChange={e=>setOrder({...order,name:e.target.value})}/></label><label>Email<input required type="email" value={order.email} onChange={e=>setOrder({...order,email:e.target.value})}/></label><label>Phone<input required value={order.phone} onChange={e=>setOrder({...order,phone:e.target.value})}/></label><label>Street address<input required value={order.address} onChange={e=>setOrder({...order,address:e.target.value})}/></label><label>City<input required value={order.city} onChange={e=>setOrder({...order,city:e.target.value})}/></label><label>State<select required value={order.state} onChange={e=>setOrder({...order,state:e.target.value})}><option value="">Select state</option>{states.map(s=><option key={s}>{s}</option>)}</select></label><label>ZIP code<input required value={order.zip} onChange={e=>setOrder({...order,zip:e.target.value})}/></label><label className="full">Notes<textarea value={order.notes} onChange={e=>setOrder({...order,notes:e.target.value})}/></label></div><button className="primary full-btn" disabled={loading}>{loading?'SUBMITTING…':'SUBMIT ORDER REQUEST →'}</button></form></>}</aside></div>}
    {adminOpen&&<div className="overlay" onClick={()=>setAdminOpen(false)}><aside className="drawer admin-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Store administration</h2><button className="icon-btn" onClick={()=>setAdminOpen(false)}><X/></button></div>{!supabase?<div className="setup-note">Supabase is not configured. Follow SETUP.md and add your project keys to the environment variables.</div>:!session?<form className="login-form" onSubmit={signIn}><ShieldCheck size={34}/><h3>Administrator sign in</h3><p>Only authorized store administrators can access this area.</p><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary full-btn" disabled={loading}>{loading?'SIGNING IN…':'SIGN IN SECURELY'}</button></form>:!isAdmin?<div className="login-form"><AlertCircle/><h3>Admin access not granted</h3><p>This account is signed in but is not listed as a store administrator. Add its user UUID to the admin_users table using the SQL instructions.</p><button className="secondary" onClick={signOut}>Sign out</button></div>:<><div className="admin-welcome"><div><b>Admin access verified</b><small>{session.user.email}</small></div><button className="secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></div><div className="admin-tabs"><button className={tab==='products'?'selected':''} onClick={()=>setTab('products')}>Products</button><button className={tab==='orders'?'selected':''} onClick={()=>setTab('orders')}>Orders</button><button className={tab==='settings'?'selected':''} onClick={()=>setTab('settings')}>Store details</button></div>
      {tab==='products'&&<div className="admin-content"><div className="admin-title"><h3>Catalog</h3><button className="secondary" onClick={newProduct}><Plus size={15}/> New product</button></div><form className="product-form" onSubmit={saveProduct}><h4>{editing?'Edit product':'Add a product'}</h4><label>Product name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><div className="field-grid"><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>Bikes</option><option>Parts</option><option>Accessories</option></select></label><label>Price (USD)<input required type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label><label>Stock<input type="number" min="0" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label></div><label>Description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label>Image URL<input value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="Or upload a photo below"/></label><label className="upload"><ImagePlus/> {uploading?'Uploading…':'Upload product photo'}<input type="file" accept="image/*" onChange={e=>uploadImage(e.target.files?.[0])}/></label>{form.image_url&&<img className="preview" src={form.image_url} alt="Product preview"/>}<div className="check-row"><label><input type="checkbox" checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})}/> Published</label><label><input type="checkbox" checked={form.featured} onChange={e=>setForm({...form,featured:e.target.checked})}/> Featured</label></div><button className="primary full-btn">SAVE PRODUCT</button>{editing&&<button type="button" className="secondary full-btn" onClick={newProduct}>CANCEL EDIT</button>}</form><div className="admin-list">{products.map(p=><div key={p.id}><img src={p.image_url} alt=""/><span><b>{p.name}</b><small>{money(p.price)} · {p.category}</small></span><button className="secondary" onClick={()=>editProduct(p)}>Edit</button><button className="danger" onClick={()=>deleteProduct(p.id)}>Delete</button></div>)}</div></div>}
      {tab==='orders'&&<div className="admin-content"><div className="admin-title"><h3>Recent orders</h3><button className="secondary" onClick={loadOrders}>Refresh</button></div>{orders.length?orders.map(o=><div className="order-card" key={o.id}><div><b>{o.customer_name}</b><small>{o.customer_email} · {o.customer_phone}</small><small>{o.shipping_address?.city}, {o.shipping_address?.state} {o.shipping_address?.zip}</small></div><b>{money(o.total)}</b><span className="status">{o.status}</span><small>{new Date(o.created_at).toLocaleString()}</small></div>):<p className="fine">No orders received yet.</p>}</div>}
      {tab==='settings'&&<form className="admin-content product-form" onSubmit={saveSettings}><h3>Store contact details</h3><p className="fine">Leave blank until you are ready to publish contact channels.</p><label>Store name<input value={settings.store_name||''} onChange={e=>setSettings({...settings,store_name:e.target.value})}/></label><label>Announcement bar<input value={settings.announcement||''} onChange={e=>setSettings({...settings,announcement:e.target.value})}/></label><label>Customer email<input type="email" value={settings.email||''} onChange={e=>setSettings({...settings,email:e.target.value})}/></label><label>Phone<input value={settings.phone||''} onChange={e=>setSettings({...settings,phone:e.target.value})}/></label><label>WhatsApp number (international format)<input value={settings.whatsapp||''} onChange={e=>setSettings({...settings,whatsapp:e.target.value})}/></label><button className="primary full-btn">SAVE STORE DETAILS</button></form>}
    </>}</aside></div>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
