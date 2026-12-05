import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Plus, Edit, Trash2, Eye, CheckCircle, Clock, XCircle, BadgeCheck,
  Building2, MessageCircle, BarChart2, Home, Star, Phone, Mail, User,
} from 'lucide-react'
import { getImageUrl } from '../lib/supabase'
import { propertiesApi, viewingsApi, reviewsApi, messagesApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { formatCurrency, formatDate, relativeTime, rentalPeriodLabel } from '../lib/format'
import {
  AREA_UNITS,
  AREA_UNIT_LABELS,
  DEFAULT_AREA_UNIT,
  DEFAULT_CURRENCY,
  GHANA_REGIONS,
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  RENTAL_FREQUENCIES,
  RENTAL_FREQUENCY_LABELS,
  TRANSACTION_TYPES,
  TRANSACTION_TYPE_LABELS,
} from '../lib/constants'
import StatCard from '../components/ui/StatCard'
import { StatusBadge, TransactionBadge } from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import { SkeletonCard } from '../components/ui/Skeleton'
import ConfirmModal from '../components/ConfirmModal'
import ImageUploader from '../components/ImageUploader'

export default function OwnerDashboard() {
  const { user, profile } = useAuth()
  const { success, error: toastError } = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('overview')
  const [properties, setProperties]     = useState([])
  const [requests, setRequests]         = useState([])
  const [reviews, setReviews]           = useState([])
  const [inquiries, setInquiries]       = useState([])
  const [stats, setStats]               = useState(null)
  const [loading, setLoading]           = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [showForm, setShowForm]         = useState(false)
  const [editingProperty, setEditingProperty] = useState(null)
  const [form, setForm] = useState({
    title: '', description: '', price: '', transaction_type: 'sale',
    property_type: 'house', city: '', area: '', size: '', rooms: '',
    region: '', gps_address: '', bathrooms: '', area_unit: DEFAULT_AREA_UNIT,
    rental_frequency: 'monthly', currency: DEFAULT_CURRENCY,
    imagePaths: [],
  })

  useEffect(() => {
    if (user) fetchAll()
  }, [user])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [props, reqs, revData, msgs] = await Promise.all([
        propertiesApi.list({ ownerId: user.id }),
        viewingsApi.list({ userId: user.id, role: 'owner' }),
        reviewsApi.getSellerReviews(user.id).catch(() => ({ reviews: [], avgRating: 0, totalCount: 0 })),
        messagesApi.list({ userId: user.id }).catch(() => []),
      ])

      setProperties(props ?? [])
      setRequests(reqs ?? [])
      setReviews(revData.reviews ?? [])
      setInquiries([])
      setStats({
        total:           props.length,
        available:       props.filter(p => p.status === 'available').length,
        rented:          props.filter(p => p.status === 'rented').length,
        sold:            props.filter(p => p.status === 'sold').length,
        pendingRequests: reqs.filter(r => r.status === 'pending').length,
        totalMessages:   msgs.length,
        avgRating:       revData.avgRating ? Number(revData.avgRating) : null,
        reviewCount:     revData.totalCount || 0,
      })
    } catch (err) {
      toastError(err.message)
    }
    setLoading(false)
  }

  const openCreate = () => {
    setEditingProperty(null)
    setForm({ title:'', description:'', price:'', transaction_type:'sale', property_type:'house', city:'', area:'', size:'', rooms:'', region:'', gps_address:'', bathrooms:'', area_unit:DEFAULT_AREA_UNIT, rental_frequency:'monthly', currency:DEFAULT_CURRENCY, imagePaths:[] })
    setShowForm(true)
  }
  const openEdit = (p) => {
    setEditingProperty(p)
    setForm({
      title:p.title, description:p.description, price:String(p.price),
      transaction_type:p.transaction_type, property_type:p.property_type,
      city:p.city, area:p.area, size:String(p.size),
      rooms:p.rooms!=null?String(p.rooms):'',
      region:p.region ?? '', gps_address:p.gps_address ?? '',
      bathrooms:p.bathrooms!=null?String(p.bathrooms):'',
      area_unit:p.area_unit ?? DEFAULT_AREA_UNIT,
      rental_frequency:p.rental_frequency ?? 'monthly',
      currency:p.currency ?? DEFAULT_CURRENCY,
      imagePaths:p.images??[],
    })
    setShowForm(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const payload = {
      title:form.title.trim(), description:form.description.trim(),
      price:parseFloat(form.price), transaction_type:form.transaction_type,
      property_type:form.property_type, city:form.city.trim(),
      area:form.area.trim(), size:parseFloat(form.size),
      rooms:form.rooms?parseInt(form.rooms):null,
      region: form.region || null,
      gps_address: form.gps_address.trim() || null,
      bathrooms: form.bathrooms ? parseInt(form.bathrooms) : null,
      area_unit: form.area_unit,
      rental_frequency: form.transaction_type === 'sale' ? null : form.rental_frequency,
      currency: form.currency || DEFAULT_CURRENCY,
      images:form.imagePaths,
      owner_id: user.id,
      owner_name: profile?.name,
    }
    try {
      if (editingProperty) {
        await propertiesApi.update(editingProperty.id, payload)
        success('Property updated')
      } else {
        await propertiesApi.create(payload)
        success('Property listed!')
      }
      setShowForm(false)
      fetchAll()
    } catch (err) {
      toastError(err.message)
    }
  }

  const deleteProperty = async (id) => {
    try {
      await propertiesApi.delete(id)
      success('Property deleted')
      fetchAll()
    } catch (err) {
      toastError(err.message)
    }
    setConfirmDelete(null)
  }

  const updateStatus = async (id, status) => {
    try {
      await propertiesApi.update(id, { status })
      setProperties(p => p.map(x => x.id === id ? { ...x, status } : x))
    } catch (err) {
      toastError(err.message)
    }
  }

  const updateRequestStatus = async (id, status) => {
    try {
      await viewingsApi.updateStatus(id, status)
      setRequests(r => r.map(x => x.id === id ? { ...x, status } : x))
      if (status === 'accepted') fetchAll()
    } catch (err) {
      toastError(err.message)
    }
  }

  const update = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const TABS = [
    { id: 'overview',    label: 'Overview',     icon: BarChart2 },
    { id: 'properties',  label: 'My Listings',  icon: Building2, count: properties.length },
    { id: 'requests',    label: 'Viewings',      icon: Eye,       count: requests.filter(r=>r.status==='pending').length },
    { id: 'inquiries',   label: 'Inquiries',     icon: User,      count: inquiries.length },
    { id: 'reviews',     label: 'My Reviews',    icon: Star,      count: reviews.length },
  ]

  const rawAvg = Number(stats?.avgRating)
  const avgRatingDisplay = !isNaN(rawAvg) && rawAvg > 0 ? rawAvg.toFixed(1) : '—'

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 pb-12 transition-colors">
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Owner Dashboard</h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">Welcome back, {profile?.name}</p>
            </div>
            <button onClick={openCreate}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 transition text-sm shadow-sm">
              <Plus className="w-4 h-4" />New Listing
            </button>
          </div>
          <div className="flex gap-0.5 mt-5 border-b border-neutral-100 dark:border-neutral-800 -mb-px overflow-x-auto">
            {TABS.map(({ id, label, icon: Icon, count }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap ${tab===id?'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400':'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}>
                <Icon className="w-4 h-4" />{label}
                {count!=null && count>0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab===id?'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300':'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'}`}>{count}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-7">
        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({length:8}).map((_,i)=><SkeletonCard key={i}/>)}</div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Listings"          value={stats?.total??0}              icon={Building2}     iconBg="bg-blue-50"    iconColor="text-blue-600"/>
                <StatCard label="Available"         value={stats?.available??0}          icon={CheckCircle}   iconBg="bg-emerald-50" iconColor="text-emerald-600"/>
                <StatCard label="Rented / Sold"     value={(stats?.rented??0)+(stats?.sold??0)} icon={Home}  iconBg="bg-orange-50"  iconColor="text-orange-600"/>
                <StatCard label="Pending Viewings"  value={stats?.pendingRequests??0}    icon={Clock}         iconBg="bg-yellow-50"  iconColor="text-yellow-600"/>
                <StatCard label="Messages"          value={stats?.totalMessages??0}      icon={MessageCircle} iconBg="bg-sky-50"     iconColor="text-sky-600"/>
                <StatCard label="Inquiries"         value={inquiries.length}             icon={User}          iconBg="bg-teal-50"    iconColor="text-teal-600"/>
                <StatCard label="Reviews"           value={`${avgRatingDisplay}★`}       icon={Star}          iconBg="bg-yellow-50"  iconColor="text-yellow-600"
                  sub={`${stats?.reviewCount??0} review${stats?.reviewCount!==1?'s':''}`}/>
                <StatCard label="Total Requests"    value={requests.length}              icon={Eye}           iconBg="bg-neutral-100" iconColor="text-neutral-600"/>
              </div>
            )}

            {/* New inquiries banner */}
            {!loading && inquiries.length > 0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
                <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
                  <h2 className="font-semibold text-neutral-900 dark:text-white text-sm flex items-center gap-2">
                    <User className="w-4 h-4 text-teal-600 dark:text-teal-400"/>Buyer Inquiries
                  </h2>
                  <button onClick={()=>setTab('inquiries')} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">View all</button>
                </div>
                <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
                  {inquiries.slice(0,4).map(inq=>(
                    <div key={inq.id} className="px-5 py-3.5 flex items-center gap-4 flex-wrap">
                      <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-sm shrink-0">
                        {inq.buyer_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-neutral-800 dark:text-neutral-200 text-sm">{inq.buyer_name}</div>
                        <div className="text-xs text-neutral-400 dark:text-neutral-500">{relativeTime(inq.revealed_at)}</div>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <a href={`tel:${inq.buyer_phone}`} className="flex items-center gap-1 text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-900/40 px-2.5 py-1.5 rounded-lg transition font-medium">
                          <Phone className="w-3 h-3"/>{inq.buyer_phone}
                        </a>
                        <a href={`mailto:${inq.buyer_email}`} className="flex items-center gap-1 text-xs bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-900/40 px-2.5 py-1.5 rounded-lg transition font-medium">
                          <Mail className="w-3 h-3"/>{inq.buyer_email}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending viewing requests */}
            {!loading && requests.filter(r=>r.status==='pending').length>0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 transition-colors">
                <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
                  <h2 className="font-semibold text-neutral-900 dark:text-white text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-500"/>Pending Viewing Requests
                  </h2>
                  <button onClick={()=>setTab('requests')} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">View all</button>
                </div>
                <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
                  {requests.filter(r=>r.status==='pending').slice(0,4).map(req=>(
                    <div key={req.id} className="px-5 py-3.5 flex items-center gap-3 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{req.profiles?.name}</div>
                        <Link to={`/property/${req.property_id}`} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">{req.properties?.title}</Link>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button onClick={()=>updateRequestStatus(req.id,'accepted')}
                          className="flex items-center gap-1 text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-900/40 px-2.5 py-1.5 rounded-lg transition font-medium">
                          <CheckCircle className="w-3.5 h-3.5"/>Accept
                        </button>
                        <button onClick={()=>updateRequestStatus(req.id,'rejected')}
                          className="flex items-center gap-1 text-xs bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-900/40 px-2.5 py-1.5 rounded-lg transition font-medium">
                          <XCircle className="w-3.5 h-3.5"/>Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 transition-colors">
              <h2 className="font-semibold text-neutral-900 dark:text-white text-sm mb-4 flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-blue-600 dark:text-blue-400"/>Quick Actions
              </h2>
              <div className="flex flex-wrap gap-3">
                <button onClick={()=>navigate('/messages')} className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40 rounded-xl text-sm font-medium transition">
                  <MessageCircle className="w-4 h-4"/>Go to Messages
                </button>
                <button onClick={()=>setTab('properties')} className="flex items-center gap-2 px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl text-sm font-medium transition">
                  <Building2 className="w-4 h-4"/>Manage Listings
                </button>
                <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl text-sm font-medium transition">
                  <Plus className="w-4 h-4"/>Add Property
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PROPERTIES */}
        {tab === 'properties' && (
          loading ? <div className="space-y-3">{Array.from({length:3}).map((_,i)=><SkeletonCard key={i}/>)}</div>
          : properties.length===0 ? (
            <EmptyState icon={Building2} title="No listings yet" description="Create your first property listing."
              action={<button onClick={openCreate} className="mt-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition shadow-sm">Add Property</button>}/>
          ) : (
            <div className="space-y-3">
              {properties.map(p=>(
                <div key={p.id} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-4 flex items-center gap-4 flex-wrap transition-colors">
                  <img src={getImageUrl(p.images?.[0]??'https://images.pexels.com/photos/106399/pexels-photo-106399.jpeg?auto=compress&cs=tinysrgb&w=200')} alt={p.title} className="w-20 h-14 rounded-xl object-cover shrink-0"/>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link to={`/property/${p.id}`} className="font-semibold text-neutral-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition text-sm">{p.title}</Link>
                      {p.is_verified && <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0"/>}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{p.area}, {p.city}</div>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="text-sm font-bold text-neutral-900 dark:text-white">{formatCurrency(p.price, { currency: p.currency })}</span>
                      {p.transaction_type !== 'sale' && p.rental_frequency && (
                        <span className="text-xs text-neutral-400 dark:text-neutral-500">/{rentalPeriodLabel(p.rental_frequency)}</span>
                      )}
                      <StatusBadge status={p.status}/><TransactionBadge type={p.transaction_type}/>
                      <span className="text-xs text-neutral-400 dark:text-neutral-500">{PROPERTY_TYPE_LABELS[p.property_type] || p.property_type}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <select value={p.status} onChange={e=>updateStatus(p.id,e.target.value)}
                      className="text-xs border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-lg px-2 py-1.5 focus:outline-none">
                      <option value="available">Available</option>
                      <option value="rented">Rented</option>
                      <option value="sold">Sold</option>
                    </select>
                    <button onClick={()=>openEdit(p)} className="p-2 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/60 transition"><Edit className="w-4 h-4"/></button>
                    <button onClick={()=>setConfirmDelete(p.id)} className="p-2 text-neutral-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/60 transition"><Trash2 className="w-4 h-4"/></button>
                    <Link to={`/property/${p.id}`} className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"><Eye className="w-4 h-4"/></Link>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* VIEWING REQUESTS */}
        {tab === 'requests' && (
          loading ? <div className="space-y-3">{Array.from({length:3}).map((_,i)=><SkeletonCard key={i}/>)}</div>
          : requests.length===0 ? (
            <EmptyState icon={Clock} title="No viewing requests yet" description="When buyers request to view your properties, they'll appear here."/>
          ) : (
            <div className="space-y-3">
              {requests.map(req=>(
                <div key={req.id} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-4 flex items-center gap-4 flex-wrap transition-colors">
                  <div className="w-10 h-10 bg-neutral-100 dark:bg-neutral-800 rounded-full flex items-center justify-center text-neutral-700 dark:text-neutral-300 font-bold text-sm shrink-0">
                    {req.profiles?.name?.charAt(0).toUpperCase()??'?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-neutral-900 dark:text-white text-sm">{req.profiles?.name}</div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">{req.profiles?.email}</div>
                    <Link to={`/property/${req.property_id}`} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">{req.properties?.title}</Link>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">{formatDate(req.created_at)}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {req.status==='pending' ? (
                      <>
                        <button onClick={()=>updateRequestStatus(req.id,'accepted')}
                          className="flex items-center gap-1 text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-900/40 px-3 py-1.5 rounded-lg transition font-medium">
                          <CheckCircle className="w-3.5 h-3.5"/>Accept
                        </button>
                        <button onClick={()=>updateRequestStatus(req.id,'rejected')}
                          className="flex items-center gap-1 text-xs bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-900/40 px-3 py-1.5 rounded-lg transition font-medium">
                          <XCircle className="w-3.5 h-3.5"/>Reject
                        </button>
                      </>
                    ) : <StatusBadge status={req.status}/>}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* INQUIRIES — buyer contact reveals */}
        {tab === 'inquiries' && (
          loading ? <div className="space-y-3">{Array.from({length:3}).map((_,i)=><SkeletonCard key={i}/>)}</div>
          : inquiries.length===0 ? (
            <EmptyState icon={User} title="No inquiries yet" description="When buyers message you about a property, their contact info will appear here automatically."/>
          ) : (
            <div className="space-y-3">
              {inquiries.map(inq=>(
                <div key={inq.id} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 transition-colors">
                  <div className="flex items-start gap-4 flex-wrap">
                    <div className="w-11 h-11 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold shrink-0">
                      {inq.buyer_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-neutral-900 dark:text-white">{inq.buyer_name}</div>
                      <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">Contacted {relativeTime(inq.revealed_at)}</div>
                      <div className="flex flex-wrap gap-3 mt-3">
                        <a href={`tel:${inq.buyer_phone}`}
                          className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 px-3 py-2 rounded-xl text-sm font-medium transition">
                          <Phone className="w-4 h-4"/>{inq.buyer_phone}
                        </a>
                        <a href={`mailto:${inq.buyer_email}`}
                          className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40 px-3 py-2 rounded-xl text-sm font-medium transition">
                          <Mail className="w-4 h-4"/>{inq.buyer_email}
                        </a>
                        <button onClick={()=>navigate('/messages')}
                          className="flex items-center gap-2 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 px-3 py-2 rounded-xl text-sm font-medium transition">
                          <MessageCircle className="w-4 h-4"/>In-app Chat
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* REVIEWS */}
        {tab === 'reviews' && (
          loading ? <div className="space-y-3">{Array.from({length:3}).map((_,i)=><SkeletonCard key={i}/>)}</div>
          : reviews.length===0 ? (
            <EmptyState icon={Star} title="No reviews yet" description="Reviews from buyers will appear here after they rate you."/>
          ) : (
            <div className="space-y-4">
              {stats?.avgRating!=null && (
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 flex items-center gap-5 transition-colors">
                  <div className="text-center">
                    <div className="text-5xl font-black text-neutral-900 dark:text-white">{avgRatingDisplay}</div>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">average</div>
                  </div>
                  <div>
                    <div className="flex gap-0.5 mb-1">
                      {[1,2,3,4,5].map(n=>(
                        <Star key={n} className={`w-5 h-5 ${n<=Math.round(stats.avgRating)?'text-yellow-400 fill-yellow-400':'text-neutral-200 dark:text-neutral-700 fill-neutral-200 dark:fill-neutral-700'}`}/>
                      ))}
                    </div>
                    <div className="text-sm text-neutral-500 dark:text-neutral-400">Based on {stats.reviewCount} review{stats.reviewCount!==1?'s':''}</div>
                  </div>
                </div>
              )}
              {reviews.map(r=>(
                <div key={r.id} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-5 transition-colors">
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-2xs"
                        style={{backgroundColor:`hsl(${r.reviewer_name.charCodeAt(0)*7%360},55%,48%)`}}>
                        {r.reviewer_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-neutral-800 dark:text-neutral-200 text-sm">{r.reviewer_name}</div>
                        <div className="text-xs text-neutral-400 dark:text-neutral-500">{formatDate(r.created_at)}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0">
                      {[1,2,3,4,5].map(n=>(
                        <Star key={n} className={`w-4 h-4 ${n<=r.rating?'text-yellow-400 fill-yellow-400':'text-neutral-200 dark:text-neutral-700 fill-neutral-200 dark:fill-neutral-700'}`}/>
                      ))}
                    </div>
                  </div>
                  {r.comment && <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{r.comment}</p>}
                  {/* Contact info visible to owner for reference */}
                  <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-neutral-50 dark:border-neutral-800">
                    <a href={`tel:${r.reviewer_phone}`} className="flex items-center gap-1 text-xs text-neutral-400 dark:text-neutral-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                      <Phone className="w-3 h-3"/>{r.reviewer_phone}
                    </a>
                    <a href={`mailto:${r.reviewer_email}`} className="flex items-center gap-1 text-xs text-neutral-400 dark:text-neutral-500 hover:text-blue-600 dark:hover:text-blue-400 transition">
                      <Mail className="w-3 h-3"/>{r.reviewer_email}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {confirmDelete && (
        <ConfirmModal title="Delete Property" message="This permanently deletes the listing and all associated data." confirmLabel="Delete"
          onConfirm={()=>deleteProperty(confirmDelete)} onCancel={()=>setConfirmDelete(null)}/>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto transition-colors">
            <div className="px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between sticky top-0 bg-white dark:bg-neutral-900 z-10">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">{editingProperty?'Edit Property':'New Listing'}</h2>
              <button onClick={()=>setShowForm(false)} className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Title</label>
                  <input value={form.title} onChange={e=>update('title',e.target.value)} required
                    className="w-full px-4 py-2.5 bg-white dark:bg-neutral-850 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" placeholder="e.g. Modern 3BR House"/>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Description</label>
                  <textarea value={form.description} onChange={e=>update('description',e.target.value)} rows={3}
                    className="w-full px-4 py-2.5 bg-white dark:bg-neutral-850 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-none"/>
                </div>
                {[
                  {key:'price',label:'Price (GH₵)',type:'number'},
                  {key:'size',label:'Size',type:'number'},
                  {key:'city',label:'City',type:'text'},
                  {key:'area',label:'Area / Neighbourhood',type:'text'},
                  {key:'rooms',label:'Bedrooms',type:'number'},
                  {key:'bathrooms',label:'Bathrooms',type:'number'},
                  {key:'gps_address',label:'GhanaPost GPS (e.g. GA-184-6204)',type:'text'},
                ].map(({key,label,type})=>(
                  <div key={key}>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{label}</label>
                    <input type={type} value={form[key]} onChange={e=>update(key,e.target.value)} required={['price','size','city','area'].includes(key)}
                      className="w-full px-4 py-2.5 bg-white dark:bg-neutral-850 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"/>
                  </div>
                ))}
                {[
                  {key:'region',label:'Region',opts:[['','Select region'],...GHANA_REGIONS.map(r=>[r.name,r.name])]},
                  {key:'area_unit',label:'Area unit',opts:AREA_UNITS.map(u=>[u,AREA_UNIT_LABELS[u]])},
                  {key:'transaction_type',label:'Transaction',opts:TRANSACTION_TYPES.map(t=>[t,TRANSACTION_TYPE_LABELS[t]])},
                  {key:'property_type',label:'Type',opts:PROPERTY_TYPES.map(t=>[t,PROPERTY_TYPE_LABELS[t]])},
                  ...(form.transaction_type !== 'sale' ? [{key:'rental_frequency',label:'Rent period',opts:RENTAL_FREQUENCIES.map(f=>[f,RENTAL_FREQUENCY_LABELS[f]])}] : []),
                ].map(({key,label,opts})=>(
                  <div key={key}>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{label}</label>
                    <select value={form[key]} onChange={e=>update(key,e.target.value)}
                      className="w-full px-4 py-2.5 bg-white dark:bg-neutral-850 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
                      {opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Images</label>
                  <ImageUploader existingPaths={form.imagePaths} onChange={paths=>setForm(f=>({...f,imagePaths:paths}))}/>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={()=>setShowForm(false)}
                  className="flex-1 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-700 dark:text-neutral-300 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800 transition">Cancel</button>
                <button type="submit" className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition shadow-sm">
                  {editingProperty?'Save Changes':'Create Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
