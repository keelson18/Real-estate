import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, MapPin, TrendingUp, Shield, MessageCircle, Star } from 'lucide-react'
import { propertiesApi, favoritesApi, statsApi } from '../services/api'
import PropertyCard from '../components/PropertyCard'
import PropertyGrid from '../components/PropertyGrid'
import { PropertyGridSkeleton } from '../components/ui/Skeleton'
import { PropertyGridError } from '../components/ui/ErrorState'
import ErrorBoundary from '../components/ui/ErrorBoundary'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { Box, Button, Chip, Container, Paper, TextField, Typography } from '@mui/material'

export default function Home() {
  const [search, setSearch] = useState('')
  const [featured, setFeatured] = useState([])
  const [favorites, setFavorites] = useState(new Set())
  const [stats, setStats] = useState({ listings: 0, users: 0, sold: 0, cities: 0 })
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const { user } = useAuth()
  const { success, info, error: toastError } = useToast()
  const navigate = useNavigate()

  useEffect(() => { fetchFeatured(); fetchStats() }, [])
  useEffect(() => { if (user) fetchFavorites() }, [user])

  const fetchFeatured = async () => {
    setLoading(true)
    setFetchError(null)
    try {
      const data = await propertiesApi.list({ status: 'available' })
      setFeatured(data?.slice(0, 6) || [])
    } catch (err) {
      setFetchError(err.message || 'Unable to retrieve featured listings')
    }
    setLoading(false)
  }

  const fetchStats = async () => {
    try {
      const data = await statsApi.getPublicStats()
      if (data) {
        setStats({
          listings: data.activeListings || 0,
          users: data.totalUsers || 0,
          sold: data.closedDeals || 0,
          cities: data.citiesAvailable || 0,
        })
      }
    } catch (_) {}
  }

  const fetchFavorites = async () => {
    try {
      const data = await favoritesApi.list(user?.id)
      setFavorites(new Set(data?.map(f => f.id) ?? []))
    } catch (_) {}
  }

  const toggleFavorite = async (propertyId) => {
    if (!user) {
      toastError('Please log in to save properties')
      navigate('/login')
      return
    }
    try {
      const res = await favoritesApi.toggle(user.id, propertyId)
      if (res.isFavorited) {
        setFavorites(f => new Set([...f, propertyId]))
        success('Saved to your favorites!')
      } else {
        setFavorites(f => { const s = new Set(f); s.delete(propertyId); return s })
        info('Removed from favorites')
      }
    } catch (err) {
      toastError(err.message || 'Failed to update favorites')
    }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    navigate(`/explore?q=${encodeURIComponent(search)}`)
  }

  const dbStats = [
    { label: 'Active Listings', value: stats.listings > 0 ? `${stats.listings.toLocaleString()}` : '0' },
    { label: 'Registered Users', value: stats.users > 0 ? `${stats.users.toLocaleString()}` : '0' },
    { label: 'Deals Closed', value: stats.sold > 0 ? `${stats.sold.toLocaleString()}` : '0' },
    { label: 'Cities Available', value: stats.cities > 0 ? `${stats.cities.toLocaleString()}` : '0' },
  ]

  const features = [
    { icon: Search, title: 'Smart Search', desc: 'Find properties with advanced filters for price, type, location and more.' },
    { icon: Shield, title: 'Verified Listings', desc: 'All verified properties are reviewed by our admin team for authenticity.' },
    { icon: MessageCircle, title: 'Direct Chat', desc: 'Message property owners directly without sharing personal contact info.' },
    { icon: Star, title: 'Save Favorites', desc: 'Build your watchlist and compare properties side by side.' },
  ]

  const quickBrowse = [
    { label: 'Buy a Home', emoji: '🏠', desc: 'Browse properties for sale', path: '/buy' },
    { label: 'Rent a Place', emoji: '🔑', desc: 'Find rental properties', path: '/rent' },
    { label: 'Apartments', emoji: '🏢', desc: 'Studio to 4-bedroom units', path: '/explore?type=apartment' },
    { label: 'Buy Land', emoji: '🌿', desc: 'Agricultural & commercial land', path: '/explore?type=land' },
    { label: 'Offices & Shops', emoji: '🏬', desc: 'Commercial spaces', path: '/explore?type=shop' },
  ]

  return (
    <div>
      {/* Hero */}
      <Box component="section" sx={{ position: 'relative', minHeight: { xs: 540, md: 580 }, display: 'flex', alignItems: 'center', overflow: 'hidden', background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)' }}>
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage: `url('https://images.pexels.com/photos/1396122/pexels-photo-1396122.jpeg?auto=compress&cs=tinysrgb&w=1600')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
        <Container maxWidth="xl" sx={{ position: 'relative', py: { xs: 8, md: 12 }, textAlign: 'center' }}>
          <Chip icon={<TrendingUp size={16} />} label="Real Estate Marketplace" variant="outlined" sx={{ mb: 3, color: '#bfdbfe', borderColor: 'rgba(96,165,250,.45)', bgcolor: 'rgba(59,130,246,.14)', '& .MuiChip-icon': { color: '#60a5fa' } }} />
          <Typography component="h1" sx={{ color: 'white', fontWeight: 800, fontSize: { xs: '2.5rem', sm: '3.25rem', md: '4rem' }, lineHeight: 1.12, mb: 2.5 }}>
            Find Your Perfect<br />
            <Box component="span" sx={{ color: '#60a5fa' }}>Property</Box>
          </Typography>
          <Typography variant="h6" sx={{ color: '#cbd5e1', fontWeight: 400, fontSize: { xs: '1rem', sm: '1.15rem' }, maxWidth: 680, mx: 'auto', mb: 4 }}>
            Discover houses, apartments, offices, shops, and land - for sale and rent.
            Thousands of verified listings updated daily.
          </Typography>
          <Box component="form" onSubmit={handleSearch} sx={{ maxWidth: 760, mx: 'auto' }}>
            <Paper elevation={12} sx={{ borderRadius: 3, p: { xs: 1, sm: 1.25 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1 }}>
                <TextField
                  fullWidth
                  variant="outlined"
                  InputProps={{ startAdornment: <MapPin size={19} style={{ marginRight: 10, color: '#64748b' }} /> }}
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search by city, area, or property title..."
                />
              <Button type="submit" variant="contained" size="large" startIcon={<Search size={17} />} sx={{ px: 3, minWidth: { sm: 140 }, borderRadius: 2, fontWeight: 700 }}>
                Search
              </Button>
            </Paper>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 3 }}>
            {[
              { value: 'house', label: 'Houses' },
              { value: 'apartment', label: 'Apartments' },
              { value: 'land', label: 'Land' },
              { value: 'office', label: 'Offices' },
              { value: 'shop', label: 'Shops' },
            ].map(({ value, label }) => (
              <Button
                key={value}
                onClick={() => navigate(`/explore?type=${value}`)}
                variant="outlined"
                sx={{ color: 'white', borderColor: 'rgba(255,255,255,.28)', bgcolor: 'rgba(255,255,255,.08)', '&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,.16)' } }}
              >
                {label}
              </Button>
            ))}
          </Box>
        </Container>
      </Box>

      {/* Stats */}
      <section className="bg-blue-600 dark:bg-blue-700 py-10 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {dbStats.map(({ label, value }) => (
              <div key={label}>
                <div className="text-3xl font-bold text-white">{value}</div>
                <div className="text-blue-100 dark:text-blue-200 text-sm mt-1">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Browse */}
      <section className="py-16 bg-white dark:bg-neutral-900 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-neutral-900 dark:text-white">What are you looking for?</h2>
            <p className="text-neutral-500 dark:text-neutral-400 mt-2">Browse by category</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
            {quickBrowse.map(({ label, emoji, desc, path }) => (
              <button
                key={label}
                onClick={() => navigate(path)}
                className="group w-full rounded-2xl border border-neutral-100 dark:border-neutral-800 hover:border-blue-200 dark:hover:border-blue-800 hover:shadow-lg transition p-6 text-center bg-white dark:bg-neutral-900/90 flex flex-col items-center justify-center"
              >
                <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">{emoji}</div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition text-sm">{label}</div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      <section className="py-16 bg-neutral-50 dark:bg-neutral-950 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-neutral-900 dark:text-white">Latest Listings</h2>
              <p className="text-neutral-500 dark:text-neutral-400 mt-1">Fresh properties added recently directly from verified sellers</p>
            </div>
            <button onClick={() => navigate('/explore')} className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-semibold transition flex items-center gap-1">
              <span>View All</span>
              <span>→</span>
            </button>
          </div>
          
          <PropertyGrid 
            limit={8}
            showControls={false}
            showDbBadge={true}
            filters={{ status: 'available' }}
          />
        </div>
      </section>

      {/* Features */}
      <section className="py-16 bg-white dark:bg-neutral-900 transition-colors">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-neutral-900 dark:text-white">Why XProperty?</h2>
            <p className="text-neutral-500 dark:text-neutral-400 mt-2">Everything you need in one platform</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="text-center p-6 rounded-2xl border border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-blue-100 dark:hover:border-blue-900/50 hover:shadow-md transition">
                <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-transparent dark:border-blue-900/40">
                  <Icon className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-semibold text-neutral-900 dark:text-white mb-2">{title}</h3>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-gradient-to-br from-slate-900 to-slate-800">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold text-white mb-4">Ready to list your property?</h2>
          <p className="text-slate-400 mb-8 text-lg">Join thousands of owners who trust XProperty to find buyers and renters.</p>
          <button
            onClick={() => navigate('/register')}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-4 rounded-2xl transition text-lg"
          >
            Start Listing Free
          </button>
        </div>
      </section>

      <footer className="bg-neutral-900 text-neutral-400 py-12">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center">
                  <span className="text-white font-bold text-xs">X</span>
                </div>
                <span className="text-white font-bold">XProperty</span>
              </div>
              <p className="text-sm text-neutral-500 leading-relaxed">The premier real estate marketplace for buying, renting, and listing properties.</p>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-3">Browse</h4>
              <ul className="space-y-2 text-sm">
                <li><button onClick={() => navigate('/buy')} className="hover:text-white transition">Buy Property</button></li>
                <li><button onClick={() => navigate('/rent')} className="hover:text-white transition">Rent Property</button></li>
                <li><button onClick={() => navigate('/explore')} className="hover:text-white transition">All Listings</button></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-3">Account</h4>
              <ul className="space-y-2 text-sm">
                <li><button onClick={() => navigate('/register')} className="hover:text-white transition">Register</button></li>
                <li><button onClick={() => navigate('/login')} className="hover:text-white transition">Sign In</button></li>
                <li><button onClick={() => navigate('/dashboard')} className="hover:text-white transition">Dashboard</button></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-3">Property Types</h4>
              <ul className="space-y-2 text-sm">
                <li><button onClick={() => navigate('/explore?type=house')} className="hover:text-white transition">Houses</button></li>
                <li><button onClick={() => navigate('/explore?type=apartment')} className="hover:text-white transition">Apartments</button></li>
                <li><button onClick={() => navigate('/explore?type=land')} className="hover:text-white transition">Land</button></li>
                <li><button onClick={() => navigate('/explore?type=office')} className="hover:text-white transition">Offices</button></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-neutral-800 pt-6 text-center text-sm text-neutral-500">
            © {new Date().getFullYear()} XProperty. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
