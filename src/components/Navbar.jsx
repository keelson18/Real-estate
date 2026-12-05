import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  AppBar, Avatar, Box, Button, Container, Divider, Drawer, IconButton,
  List, ListItemButton, ListItemText, Menu, MenuItem, Toolbar, Typography,
} from '@mui/material'
import { Heart, Home, LayoutDashboard, LogOut, Menu as MenuIcon, MessageCircle, Shield, UserCog, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import ThemeToggle from './ThemeToggle'

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore' },
  { to: '/buy', label: 'Buy' },
  { to: '/rent', label: 'Rent' },
]

export default function Navbar() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileAnchor, setProfileAnchor] = useState(null)

  const closeMobile = () => setMobileOpen(false)
  const handleSignOut = async () => {
    setProfileAnchor(null)
    closeMobile()
    await signOut()
    navigate('/')
  }

  const linkButton = (to, label) => (
    <Button
      key={to}
      component={Link}
      to={to}
      color={location.pathname === to ? 'primary' : 'inherit'}
      sx={{ px: 1.5, minWidth: 0, fontWeight: location.pathname === to ? 700 : 500 }}
    >
      {label}
    </Button>
  )

  const accountLinks = user ? (
    <>
      <Button component={Link} to="/favorites" color="inherit" startIcon={<Heart size={17} />}>Favorites</Button>
      <Button component={Link} to="/messages" color="inherit" startIcon={<MessageCircle size={17} />}>Messages</Button>
      {profile?.role === 'admin' && (
        <Button component={Link} to="/admin" color="inherit" startIcon={<Shield size={17} />}>Admin</Button>
      )}
      <Button component={Link} to="/dashboard" color="inherit" startIcon={<LayoutDashboard size={17} />}>Dashboard</Button>
      <IconButton
        aria-label="Open account menu"
        onClick={(event) => setProfileAnchor(event.currentTarget)}
        sx={{ ml: 0.5, p: 0.5 }}
      >
        <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontWeight: 700 }}>
          {profile?.name?.charAt(0).toUpperCase() || 'U'}
        </Avatar>
      </IconButton>
      <Menu
        anchorEl={profileAnchor}
        open={Boolean(profileAnchor)}
        onClose={() => setProfileAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Box sx={{ px: 2, py: 1, maxWidth: 240 }}>
          <Typography variant="subtitle2" noWrap>{profile?.name || user.email}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>{profile?.role || 'User'}</Typography>
        </Box>
        <Divider />
        <MenuItem component={Link} to="/profile" onClick={() => setProfileAnchor(null)}>
          <UserCog size={17} style={{ marginRight: 12 }} /> Profile settings
        </MenuItem>
        <MenuItem onClick={handleSignOut} sx={{ color: 'error.main' }}>
          <LogOut size={17} style={{ marginRight: 12 }} /> Sign out
        </MenuItem>
      </Menu>
    </>
  ) : (
    <>
      <Button component={Link} to="/login" color="inherit">Sign in</Button>
      <Button component={Link} to="/register" variant="contained" disableElevation sx={{ px: 2.25 }}>Get started</Button>
    </>
  )

  return (
    <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', zIndex: (theme) => theme.zIndex.drawer + 1 }}>
      <Container maxWidth="xl" disableGutters sx={{ px: { xs: 2, sm: 3, lg: 4 } }}>
        <Toolbar disableGutters sx={{ minHeight: { xs: 64, md: 72 }, gap: 2 }}>
          <Box component={Link} to="/" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, color: 'text.primary', textDecoration: 'none', flexShrink: 0 }}>
            <Box sx={{ width: 38, height: 38, bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 2.5, display: 'grid', placeItems: 'center' }}>
              <Home size={21} />
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: '-0.04em' }}>XProperty</Typography>
          </Box>

          <Box component="nav" aria-label="Main navigation" sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', ml: 3, gap: 0.5 }}>
            {navLinks.map(({ to, label }) => linkButton(to, label))}
          </Box>

          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 0.5 }}>
            <ThemeToggle showMenu />
            {accountLinks}
          </Box>
          <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 0.5 }}>
            <ThemeToggle />
            <IconButton aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'} onClick={() => setMobileOpen((open) => !open)}>
              {mobileOpen ? <X size={22} /> : <MenuIcon size={22} />}
            </IconButton>
          </Box>
        </Toolbar>
      </Container>

      <Drawer anchor="right" open={mobileOpen} onClose={closeMobile} sx={{ display: { md: 'none' } }}>
        <Box sx={{ width: 'min(88vw, 340px)', pt: 2 }} role="presentation">
          <Box sx={{ px: 2, pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="subtitle1" fontWeight={700}>Menu</Typography>
            <IconButton aria-label="Close navigation menu" onClick={closeMobile}><X size={20} /></IconButton>
          </Box>
          <Divider />
          <List sx={{ px: 1, py: 1 }}>
            {navLinks.map(({ to, label }) => (
              <ListItemButton key={to} component={Link} to={to} selected={location.pathname === to} onClick={closeMobile} sx={{ borderRadius: 2, minHeight: 48 }}>
                <ListItemText primary={label} primaryTypographyProps={{ fontWeight: location.pathname === to ? 700 : 500 }} />
              </ListItemButton>
            ))}
          </List>
          <Divider />
          {user ? (
            <List sx={{ px: 1, py: 1 }}>
              <Box sx={{ px: 1.5, py: 1.5 }}>
                <Typography variant="subtitle2" noWrap>{profile?.name || user.email}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>{profile?.role || 'User'}</Typography>
              </Box>
              <ListItemButton component={Link} to="/favorites" onClick={closeMobile} sx={{ borderRadius: 2, minHeight: 48 }}><Heart size={18} /><ListItemText sx={{ ml: 1.5 }} primary="Favorites" /></ListItemButton>
              <ListItemButton component={Link} to="/messages" onClick={closeMobile} sx={{ borderRadius: 2, minHeight: 48 }}><MessageCircle size={18} /><ListItemText sx={{ ml: 1.5 }} primary="Messages" /></ListItemButton>
              {profile?.role === 'admin' && <ListItemButton component={Link} to="/admin" onClick={closeMobile} sx={{ borderRadius: 2, minHeight: 48 }}><Shield size={18} /><ListItemText sx={{ ml: 1.5 }} primary="Admin" /></ListItemButton>}
              <ListItemButton component={Link} to="/dashboard" onClick={closeMobile} sx={{ borderRadius: 2, minHeight: 48 }}><LayoutDashboard size={18} /><ListItemText sx={{ ml: 1.5 }} primary="Dashboard" /></ListItemButton>
              <ListItemButton component={Link} to="/profile" onClick={closeMobile} sx={{ borderRadius: 2, minHeight: 48 }}><UserCog size={18} /><ListItemText sx={{ ml: 1.5 }} primary="Profile settings" /></ListItemButton>
              <ListItemButton onClick={handleSignOut} sx={{ borderRadius: 2, minHeight: 48, color: 'error.main' }}><LogOut size={18} /><ListItemText sx={{ ml: 1.5 }} primary="Sign out" /></ListItemButton>
            </List>
          ) : (
            <Box sx={{ px: 2, py: 2, display: 'grid', gap: 1.25 }}>
              <Button component={Link} to="/login" variant="outlined" onClick={closeMobile}>Sign in</Button>
              <Button component={Link} to="/register" variant="contained" onClick={closeMobile}>Get started</Button>
            </Box>
          )}
        </Box>
      </Drawer>
    </AppBar>
  )
}
