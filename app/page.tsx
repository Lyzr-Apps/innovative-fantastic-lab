'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FiLoader, FiX, FiCheck, FiSend, FiCopy, FiSearch, FiMenu, FiArrowLeft, FiExternalLink, FiRefreshCw, FiAlertCircle, FiChevronRight, FiChevronDown, FiPlus, FiFileText, FiArrowRight, FiInfo } from 'react-icons/fi'

// ======== Constants ========
const MANAGER_AGENT_ID = '698b7c76c842cd45cda56f4b'
const CONTENT_WRITER_ID = '698b7c36f0ec4d8b7099bf17'
const SEO_ANALYST_ID = '698b7c37c842cd45cda56f4a'
const GRAPHICS_GENERATOR_ID = '698b7c37cdfd6e2fd6797027'
const LYZR_API_KEY = process.env.NEXT_PUBLIC_LYZR_API_KEY || ''

const THEME_VARS = {
  '--background': '30 40% 98%',
  '--foreground': '20 40% 10%',
  '--card': '30 40% 96%',
  '--card-foreground': '20 40% 10%',
  '--popover': '30 40% 94%',
  '--popover-foreground': '20 40% 10%',
  '--primary': '24 95% 53%',
  '--primary-foreground': '30 40% 98%',
  '--secondary': '30 35% 92%',
  '--secondary-foreground': '20 40% 15%',
  '--accent': '12 80% 50%',
  '--accent-foreground': '30 40% 98%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 98%',
  '--muted': '30 30% 90%',
  '--muted-foreground': '20 25% 45%',
  '--border': '30 35% 88%',
  '--input': '30 30% 80%',
  '--ring': '24 95% 53%',
  '--radius': '0.875rem',
} as React.CSSProperties

// ======== Interfaces ========
interface BlogPost {
  title: string
  content: string
  summary: string
}

interface SocialMediaPost {
  platform: string
  caption: string
  hashtags: string[]
}

interface AdCopy {
  headlines: string[]
  body_copy: string
  ctas: string[]
}

interface ContentDeliverables {
  blog_post?: BlogPost
  social_media_posts?: SocialMediaPost[]
  ad_copy?: AdCopy
}

interface KeywordItem {
  keyword: string
  search_volume: string
  difficulty: string
}

interface HeadingItem {
  level: string
  text: string
}

interface SEOAnalysis {
  primary_keywords?: KeywordItem[]
  secondary_keywords?: string[]
  meta_title?: string
  meta_description?: string
  heading_structure?: HeadingItem[]
  optimization_checklist?: string[]
  recommendations?: string[]
}

interface VisualAsset {
  preview_url: string
  description: string
  intended_use: string
}

interface DesignNotes {
  palette: string
  consistency: string
}

interface VisualAssets {
  blog_header?: VisualAsset
  instagram_post?: VisualAsset
  linkedin_banner?: VisualAsset
  twitter_post?: VisualAsset
  design_notes?: DesignNotes
}

interface CampaignData {
  campaign_topic?: string
  target_audience?: string
  content_deliverables?: ContentDeliverables
  seo_analysis?: SEOAnalysis
  visual_assets?: VisualAssets
  coordination_notes?: string
  summary?: string
  raw_text?: string
}

interface SavedCampaign {
  id: string
  topic: string
  audience: string
  timestamp: string
  data: CampaignData
}

interface CampaignFormData {
  topic: string
  audience: string
  contentTypes: string[]
  brandGuidelines: string
}

interface ActivityEvent {
  id: string
  type: string
  message: string
  timestamp: string
  agent?: string
}

// ======== Helper: Generate session ID ========
function generateSessionId(agentId: string): string {
  const ts = typeof window !== 'undefined' ? Date.now().toString(36) : 'ssr'
  const rand = typeof window !== 'undefined' ? Math.random().toString(36).substring(2, 8) : '000000'
  return `session_${agentId.slice(0, 8)}_${ts}_${rand}`
}

// ======== Parse Manager Response ========
function parseManagerResponse(normalized: any, rawResponse?: string): CampaignData {
  if (normalized?.result?.data) {
    const d = normalized.result.data
    return {
      campaign_topic: d?.campaign_topic ?? '',
      target_audience: d?.target_audience ?? '',
      content_deliverables: d?.content_deliverables ?? undefined,
      seo_analysis: d?.seo_analysis ?? undefined,
      visual_assets: d?.visual_assets ?? undefined,
      coordination_notes: d?.coordination_notes ?? '',
      summary: normalized?.result?.summary ?? '',
    }
  }

  const textCandidate = normalized?.result?.text ?? normalized?.message ?? ''
  if (typeof textCandidate === 'string' && textCandidate.length > 0) {
    const parsed = tryParseJSON(textCandidate)
    if (parsed?.data) {
      return {
        campaign_topic: parsed.data?.campaign_topic ?? '',
        target_audience: parsed.data?.target_audience ?? '',
        content_deliverables: parsed.data?.content_deliverables ?? undefined,
        seo_analysis: parsed.data?.seo_analysis ?? undefined,
        visual_assets: parsed.data?.visual_assets ?? undefined,
        coordination_notes: parsed.data?.coordination_notes ?? '',
        summary: parsed?.summary ?? '',
      }
    }
    if (parsed?.content_deliverables || parsed?.seo_analysis || parsed?.visual_assets) {
      return {
        campaign_topic: parsed?.campaign_topic ?? '',
        target_audience: parsed?.target_audience ?? '',
        content_deliverables: parsed?.content_deliverables ?? undefined,
        seo_analysis: parsed?.seo_analysis ?? undefined,
        visual_assets: parsed?.visual_assets ?? undefined,
        coordination_notes: parsed?.coordination_notes ?? '',
        summary: parsed?.summary ?? '',
      }
    }
  }

  if (rawResponse && typeof rawResponse === 'string') {
    const parsed = tryParseJSON(rawResponse)
    if (parsed?.data || parsed?.content_deliverables) {
      const root = parsed?.data ?? parsed
      return {
        campaign_topic: root?.campaign_topic ?? '',
        target_audience: root?.target_audience ?? '',
        content_deliverables: root?.content_deliverables ?? undefined,
        seo_analysis: root?.seo_analysis ?? undefined,
        visual_assets: root?.visual_assets ?? undefined,
        coordination_notes: root?.coordination_notes ?? '',
        summary: parsed?.summary ?? root?.summary ?? '',
      }
    }
  }

  if (normalized?.result?.content_deliverables || normalized?.result?.seo_analysis) {
    const r = normalized.result
    return {
      campaign_topic: r?.campaign_topic ?? '',
      target_audience: r?.target_audience ?? '',
      content_deliverables: r?.content_deliverables ?? undefined,
      seo_analysis: r?.seo_analysis ?? undefined,
      visual_assets: r?.visual_assets ?? undefined,
      coordination_notes: r?.coordination_notes ?? '',
      summary: r?.summary ?? '',
    }
  }

  const fallbackText = typeof normalized?.result === 'string'
    ? normalized.result
    : typeof normalized?.message === 'string'
      ? normalized.message
      : typeof textCandidate === 'string'
        ? textCandidate
        : rawResponse ?? ''

  return {
    raw_text: fallbackText,
    summary: 'Response received but could not be parsed into structured format.',
  }
}

function tryParseJSON(text: string): any {
  try {
    return JSON.parse(text)
  } catch {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0])
      } catch {
        return null
      }
    }
    return null
  }
}

// ======== Sample Data ========
const SAMPLE_CAMPAIGN_DATA: CampaignData = {
  campaign_topic: 'Summer Product Launch for Social Media Managers',
  target_audience: 'Social Media Managers seeking new tools and upgrades to enhance their workflow, analytics, and team collaboration during the summer season.',
  summary: 'Complete, cohesive marketing campaign for a Summer Product Launch targeting Social Media Managers.',
  content_deliverables: {
    blog_post: {
      title: 'Ignite Your Summer Strategy: Introducing Our Hottest Social Media Tool Upgrades',
      content: 'Summer is here -- and with it comes fresh opportunities to level up your social media game! As every savvy Social Media Manager knows, the digital landscape doesn\'t take a vacation.\n\nWhy This Summer Launch Is a Game-Changer\nSocial media never stands still, and neither should your toolkit. Our new features are engineered to keep you ahead of trends.\n\nSeamless Scheduling On-the-Go\nNo more being tied to your desk -- now you can plan, edit, and approve posts from anywhere.\n\nReal-Time Performance Dashboards\nStay in control with our updated analytics dashboards, providing instant insights into what\'s trending.\n\nCollaboration, Simplified\nOur enhanced team collaboration features let you assign roles, manage approvals, and communicate seamlessly.\n\nConclusion: Ready to Make Waves?\nThis summer, fuel your social media strategy with bold new tools built to help you connect, create, and convert like never before.',
      summary: 'A vibrant, actionable blog post introducing the summer product upgrades for social media managers.'
    },
    social_media_posts: [
      { platform: 'Instagram', caption: 'Summer just got social! Our latest upgrades let you manage, schedule, and analyze posts on the go -- anytime, anywhere. Ready to elevate your campaigns?', hashtags: ['#SummerSocialTools', '#SocialMediaInnovation', '#SMMUpgrade'] },
      { platform: 'Twitter/X', caption: 'New summer features are here! Streamline your workflow, unlock real-time analytics, and collaborate easily.', hashtags: ['#SMMTools', '#SummerLaunch', '#SocialMediaManager'] },
      { platform: 'LinkedIn', caption: 'Introducing our hottest product upgrades of the summer -- built to help Social Media Managers plan, execute, and report campaigns with unmatched efficiency.', hashtags: ['#SocialMediaManagement', '#Innovation', '#SummerLaunch'] },
      { platform: 'Facebook', caption: 'Say hello to a smarter, more innovative summer with our latest social media management features!', hashtags: ['#SummerUpgrade', '#SocialMediaTools', '#TeamSuccess'] }
    ],
    ad_copy: {
      headlines: ['Supercharge Your Summer Social Strategy!', 'Get Ahead with Our Innovative Summer Upgrades', 'Smarter Social Campaigns Start Here'],
      body_copy: 'This summer, take your socials to new heights! Our latest product upgrades are tailor-made for Social Media Managers looking to simplify workflows, ignite creativity, and deliver measurable results.',
      ctas: ['Explore the New Features', 'Start Your Free Trial', 'See It in Action Now']
    }
  },
  seo_analysis: {
    primary_keywords: [
      { keyword: 'Summer product launch', search_volume: '1,000', difficulty: '35' },
      { keyword: 'Social media marketing tips', search_volume: '800', difficulty: '40' },
      { keyword: 'Social media strategies', search_volume: '1,300', difficulty: '42' }
    ],
    secondary_keywords: ['summer marketing ideas', 'social media content planning', 'digital marketing trends', 'engagement strategies for social media'],
    meta_title: 'Summer Product Launch: Strategies for Social Media Managers',
    meta_description: 'Discover effective strategies and tips for a successful summer product launch targeted at social media managers. Boost engagement and reach!',
    heading_structure: [
      { level: 'H1', text: 'Ultimate Guide to Summer Product Launch for Social Media Managers' },
      { level: 'H2', text: 'Why Summer Product Launches Matter' },
      { level: 'H2', text: 'Key Strategies for Successful Launches' },
      { level: 'H3', text: 'Crafting an Engaging Campaign' },
      { level: 'H3', text: 'Utilizing Influencers and Partnerships' },
      { level: 'H2', text: 'Measuring Success: Metrics to Track' }
    ],
    optimization_checklist: [
      'Incorporate primary keywords naturally in headings and body text.',
      'Use secondary keywords in subheadings and captions.',
      'Optimize images with alt text that includes keywords.',
      'Create an internal linking strategy.',
      'Ensure the URL structure is clean and includes primary keywords.'
    ],
    recommendations: [
      'Leverage visuals and infographics to enhance the content and shareability.',
      'Utilize social media platforms to promote posts with targeted ads.',
      'Engage with followers through interactive content such as polls or quizzes.',
      'Monitor performance metrics and adjust strategies in real-time.'
    ]
  },
  visual_assets: {
    blog_header: { preview_url: 'https://url-shortner.studio.lyzr.ai/01d3a5f1', description: 'Vibrant, modern blog header with sunbursts, palm leaves, abstract waves.', intended_use: 'Top section of blog posts or landing pages.' },
    instagram_post: { preview_url: 'https://url-shortner.studio.lyzr.ai/138f7f41', description: 'Bright Instagram post using bold summer shapes, modern abstraction.', intended_use: 'Instagram feed or story.' },
    linkedin_banner: { preview_url: 'https://url-shortner.studio.lyzr.ai/a1052ea6', description: 'Sleek LinkedIn banner with stylized sun rays, minimal palm accents.', intended_use: 'LinkedIn company/event page or promoted post.' },
    twitter_post: { preview_url: 'https://url-shortner.studio.lyzr.ai/af35d071', description: 'Energetic Twitter graphic with abstract digital waves, icons, bold CTAs.', intended_use: 'Twitter posts or promoted tweets.' },
    design_notes: { palette: 'Blues, corals, yellows -- evoke energy and summer.', consistency: 'All visuals follow trend-aware, professional aesthetic tailored to social media managers.' }
  },
  coordination_notes: 'All sections -- content, graphics, and SEO -- align on the energetic, professional, and innovative summer theme.'
}

// ======== Activity Stream Hook ========
function useActivityStream(sessionId: string | null) {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const eventIdRef = useRef(0)

  const connect = useCallback((sid: string) => {
    if (wsRef.current) {
      wsRef.current.close()
    }
    try {
      const ws = new WebSocket(`wss://metrics.studio.lyzr.ai/ws/${sid}?x-api-key=${LYZR_API_KEY}`)
      wsRef.current = ws

      ws.onopen = () => {
        setIsConnected(true)
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          const newEvent: ActivityEvent = {
            id: `evt_${eventIdRef.current++}`,
            type: data?.type ?? 'info',
            message: data?.message ?? data?.text ?? JSON.stringify(data),
            timestamp: new Date().toISOString(),
            agent: data?.agent_name ?? data?.agent ?? undefined,
          }
          setEvents(prev => [...prev, newEvent])
        } catch {
          const newEvent: ActivityEvent = {
            id: `evt_${eventIdRef.current++}`,
            type: 'info',
            message: String(event.data),
            timestamp: new Date().toISOString(),
          }
          setEvents(prev => [...prev, newEvent])
        }
      }

      ws.onclose = () => {
        setIsConnected(false)
      }

      ws.onerror = () => {
        setIsConnected(false)
      }
    } catch {
      setIsConnected(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    setIsConnected(false)
  }, [])

  const clearEvents = useCallback(() => {
    setEvents([])
  }, [])

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  return { events, isConnected, connect, disconnect, clearEvents }
}

// ======== Inline Icon Components ========
function LayersIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  )
}

function BarChartIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="12" y1="20" x2="12" y2="10" />
      <line x1="18" y1="20" x2="18" y2="4" />
      <line x1="6" y1="20" x2="6" y2="16" />
    </svg>
  )
}

function ImageIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  )
}

function TargetIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  )
}

function HashIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="3" x2="8" y2="21" />
      <line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  )
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  )
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

function TrendingUpIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  )
}

function ActivityIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  )
}

function EditIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  )
}

// ======== Inline Checkbox Component ========
function InlineCheckbox({ checked, className }: { checked?: boolean; className?: string }) {
  return (
    <div className={`h-4 w-4 rounded border shrink-0 flex items-center justify-center ${checked ? 'bg-primary border-primary' : 'border-border'} ${className ?? ''}`}>
      {checked && <FiCheck className="h-3 w-3 text-primary-foreground" />}
    </div>
  )
}

// ======== Inline Progress Bar ========
function InlineProgress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={`w-full bg-secondary rounded-full overflow-hidden ${className ?? ''}`}>
      <div className="bg-primary h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

// ======== Sub Components ========

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleCopy} className="gap-1.5 text-muted-foreground hover:text-foreground transition-colors">
      {copied ? <FiCheck className="h-3.5 w-3.5 text-emerald-500" /> : <FiCopy className="h-3.5 w-3.5" />}
      {label && <span className="text-xs">{copied ? 'Copied' : label}</span>}
    </Button>
  )
}

function ActivityPanel({ events, isConnected }: { events: ActivityEvent[]; isConnected: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [events])

  if (events.length === 0 && !isConnected) return null

  return (
    <Card className="bg-card/80 backdrop-blur-md border-border/60">
      <CardHeader className="pb-2 pt-3 px-4">
        <div className="flex items-center gap-2">
          <ActivityIcon className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm font-medium">Agent Activity</CardTitle>
          {isConnected && (
            <span className="ml-auto flex items-center gap-1.5 text-xs text-emerald-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-3">
        <div ref={scrollRef} className="max-h-40 overflow-y-auto space-y-1.5">
          {events.map((evt) => (
            <div key={evt.id} className="flex items-start gap-2 text-xs">
              <span className="text-muted-foreground shrink-0 mt-0.5">
                {evt.type === 'thinking' && <FiLoader className="h-3 w-3 animate-spin" />}
                {evt.type === 'processing' && <ActivityIcon className="h-3 w-3 text-primary" />}
                {evt.type === 'completion' && <CheckCircleIcon className="h-3 w-3 text-emerald-500" />}
                {evt.type !== 'thinking' && evt.type !== 'processing' && evt.type !== 'completion' && <FiChevronRight className="h-3 w-3" />}
              </span>
              <span className="text-foreground/80 leading-relaxed">
                {evt.agent && <span className="font-medium text-primary">{evt.agent}: </span>}
                {evt.message}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function AgentStatusPanel({ activeAgentId, isLoading }: { activeAgentId: string | null; isLoading: boolean }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Marketing Campaign Manager', role: 'Coordinator' },
    { id: CONTENT_WRITER_ID, name: 'Content Writer', role: 'Blog & Social Content' },
    { id: SEO_ANALYST_ID, name: 'SEO Analyst', role: 'Keywords & Optimization' },
    { id: GRAPHICS_GENERATOR_ID, name: 'Graphics Generator', role: 'Visual Assets' },
  ]

  return (
    <Card className="bg-card/60 backdrop-blur-md border-border/50">
      <CardHeader className="pb-2 pt-3 px-4">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Agent Network</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 space-y-1.5">
        {agents.map((agent) => {
          const isActive = isLoading && (activeAgentId === agent.id || activeAgentId === MANAGER_AGENT_ID)
          return (
            <div key={agent.id} className="flex items-center gap-2 text-xs">
              <span className={`h-2 w-2 rounded-full shrink-0 ${isActive ? 'bg-primary animate-pulse' : 'bg-muted-foreground/30'}`} />
              <span className={`font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>{agent.name}</span>
              <span className="text-muted-foreground/60 ml-auto">{agent.role}</span>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

function ContentTab({ data }: { data: CampaignData }) {
  const blogPost = data?.content_deliverables?.blog_post
  const socialPosts = Array.isArray(data?.content_deliverables?.social_media_posts) ? data.content_deliverables!.social_media_posts : []
  const adCopy = data?.content_deliverables?.ad_copy
  const headlines = Array.isArray(adCopy?.headlines) ? adCopy!.headlines : []
  const ctas = Array.isArray(adCopy?.ctas) ? adCopy!.ctas : []

  const platformColors: Record<string, string> = {
    'Instagram': 'bg-pink-100 text-pink-700 border-pink-200',
    'Twitter/X': 'bg-sky-100 text-sky-700 border-sky-200',
    'LinkedIn': 'bg-blue-100 text-blue-700 border-blue-200',
    'Facebook': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  }

  return (
    <div className="space-y-6">
      {blogPost && (
        <Card className="bg-card/70 backdrop-blur-md border-border/50 overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <FiFileText className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">{blogPost?.title ?? 'Blog Post'}</CardTitle>
                  {blogPost?.summary && <CardDescription className="text-xs mt-0.5">{blogPost.summary}</CardDescription>}
                </div>
              </div>
              <CopyButton text={`${blogPost?.title ?? ''}\n\n${blogPost?.content ?? ''}`} label="Copy" />
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="max-w-none text-foreground/85 leading-relaxed">
              {(blogPost?.content ?? '').split('\n').map((line, i) => {
                const trimmed = line.trim()
                if (!trimmed) return <div key={i} className="h-3" />
                if (trimmed.startsWith('Section') || trimmed.startsWith('Why') || trimmed.startsWith('Conclusion') || trimmed.startsWith('Call') || trimmed.startsWith('Seamless') || trimmed.startsWith('Real-Time') || trimmed.startsWith('Collaboration')) {
                  return <h3 key={i} className="text-sm font-semibold text-foreground mt-4 mb-1.5">{trimmed}</h3>
                }
                return <p key={i} className="text-sm mb-2">{trimmed}</p>
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {socialPosts.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <HashIcon className="h-4 w-4 text-primary" />
            Social Media Posts
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {socialPosts.map((post, i) => {
              const colors = platformColors[post?.platform ?? ''] ?? 'bg-muted text-muted-foreground border-border'
              return (
                <Card key={i} className="bg-card/70 backdrop-blur-md border-border/50">
                  <CardHeader className="pb-2 pt-3 px-4">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={`text-xs font-medium ${colors}`}>{post?.platform ?? 'Unknown'}</Badge>
                      <CopyButton text={post?.caption ?? ''} />
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-3">
                    <p className="text-sm text-foreground/80 leading-relaxed mb-2">{post?.caption ?? ''}</p>
                    <div className="flex flex-wrap gap-1">
                      {Array.isArray(post?.hashtags) && post.hashtags.map((tag, j) => (
                        <span key={j} className="text-xs text-primary/70 font-medium">{tag}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {adCopy && (
        <Card className="bg-card/70 backdrop-blur-md border-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-accent/10 flex items-center justify-center">
                <TargetIcon className="h-4 w-4 text-accent" />
              </div>
              <CardTitle className="text-base font-semibold">Ad Copy</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {headlines.length > 0 && (
              <div>
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Headlines</Label>
                <div className="mt-1.5 space-y-1.5">
                  {headlines.map((h, i) => (
                    <div key={i} className="flex items-center justify-between bg-background/60 rounded-lg px-3 py-2">
                      <span className="text-sm font-medium">{h}</span>
                      <CopyButton text={h} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {adCopy?.body_copy && (
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Body Copy</Label>
                  <CopyButton text={adCopy.body_copy} label="Copy" />
                </div>
                <p className="text-sm text-foreground/80 leading-relaxed mt-1.5 bg-background/60 rounded-lg px-3 py-2">{adCopy.body_copy}</p>
              </div>
            )}
            {ctas.length > 0 && (
              <div>
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Calls to Action</Label>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {ctas.map((cta, i) => (
                    <Badge key={i} className="bg-primary/10 text-primary hover:bg-primary/20 cursor-default font-medium">{cta}</Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function SEOTab({ data }: { data: CampaignData }) {
  const seo = data?.seo_analysis
  const primaryKw = Array.isArray(seo?.primary_keywords) ? seo!.primary_keywords : []
  const secondaryKw = Array.isArray(seo?.secondary_keywords) ? seo!.secondary_keywords : []
  const headings = Array.isArray(seo?.heading_structure) ? seo!.heading_structure : []
  const checklist = Array.isArray(seo?.optimization_checklist) ? seo!.optimization_checklist : []
  const recommendations = Array.isArray(seo?.recommendations) ? seo!.recommendations : []

  const getDifficultyColor = (diff: string) => {
    const num = parseInt(diff, 10)
    if (isNaN(num)) return 'bg-muted text-muted-foreground'
    if (num <= 30) return 'bg-emerald-100 text-emerald-700'
    if (num <= 50) return 'bg-amber-100 text-amber-700'
    return 'bg-red-100 text-red-700'
  }

  return (
    <div className="space-y-6">
      {(seo?.meta_title || seo?.meta_description) && (
        <Card className="bg-card/70 backdrop-blur-md border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <FiSearch className="h-4 w-4 text-primary" />
              Meta Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {seo?.meta_title && (
              <div className="bg-background/60 rounded-lg px-3 py-2.5">
                <div className="flex items-center justify-between mb-1">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Meta Title</Label>
                  <CopyButton text={seo.meta_title} />
                </div>
                <p className="text-sm font-medium text-primary">{seo.meta_title}</p>
              </div>
            )}
            {seo?.meta_description && (
              <div className="bg-background/60 rounded-lg px-3 py-2.5">
                <div className="flex items-center justify-between mb-1">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Meta Description</Label>
                  <CopyButton text={seo.meta_description} />
                </div>
                <p className="text-sm text-foreground/80">{seo.meta_description}</p>
                <p className="text-xs text-muted-foreground mt-1">{(seo.meta_description?.length ?? 0)} characters</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {primaryKw.length > 0 && (
        <Card className="bg-card/70 backdrop-blur-md border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <TrendingUpIcon className="h-4 w-4 text-primary" />
              Primary Keywords
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left text-xs font-medium text-muted-foreground py-2 pr-4">Keyword</th>
                    <th className="text-right text-xs font-medium text-muted-foreground py-2 px-4">Search Volume</th>
                    <th className="text-right text-xs font-medium text-muted-foreground py-2 pl-4">Difficulty</th>
                  </tr>
                </thead>
                <tbody>
                  {primaryKw.map((kw, i) => (
                    <tr key={i} className="border-b border-border/30 last:border-0">
                      <td className="font-medium py-2.5 pr-4">{kw?.keyword ?? ''}</td>
                      <td className="text-right py-2.5 px-4">{kw?.search_volume ?? '-'}</td>
                      <td className="text-right py-2.5 pl-4">
                        <Badge variant="outline" className={`text-xs ${getDifficultyColor(kw?.difficulty ?? '')}`}>{kw?.difficulty ?? '-'}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {secondaryKw.length > 0 && (
        <div>
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Secondary Keywords</Label>
          <div className="flex flex-wrap gap-2 mt-2">
            {secondaryKw.map((kw, i) => (
              <Badge key={i} variant="secondary" className="text-xs font-medium">{typeof kw === 'string' ? kw : ''}</Badge>
            ))}
          </div>
        </div>
      )}

      {headings.length > 0 && (
        <Card className="bg-card/70 backdrop-blur-md border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Heading Structure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {headings.map((h, i) => {
                const indent = h?.level === 'H1' ? 'pl-0' : h?.level === 'H2' ? 'pl-4' : h?.level === 'H3' ? 'pl-8' : 'pl-12'
                return (
                  <div key={i} className={`flex items-center gap-2 ${indent} py-1`}>
                    <Badge variant="outline" className="text-xs shrink-0 font-mono">{h?.level ?? ''}</Badge>
                    <span className="text-sm text-foreground/80">{h?.text ?? ''}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {checklist.length > 0 && (
          <Card className="bg-card/70 backdrop-blur-md border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
                Optimization Checklist
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {checklist.map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <InlineCheckbox checked className="mt-0.5" />
                    <span className="text-sm text-foreground/80 leading-relaxed">{typeof item === 'string' ? item : ''}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {recommendations.length > 0 && (
          <Card className="bg-card/70 backdrop-blur-md border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <TrendingUpIcon className="h-4 w-4 text-primary" />
                Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <FiChevronRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span className="text-sm text-foreground/80 leading-relaxed">{typeof rec === 'string' ? rec : ''}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

function GraphicsTab({ data }: { data: CampaignData }) {
  const va = data?.visual_assets
  const assetKeys: Array<{ key: string; label: string }> = [
    { key: 'blog_header', label: 'Blog Header' },
    { key: 'instagram_post', label: 'Instagram Post' },
    { key: 'linkedin_banner', label: 'LinkedIn Banner' },
    { key: 'twitter_post', label: 'Twitter Post' },
  ]

  const assets = assetKeys
    .map(({ key, label }) => {
      const asset = (va as any)?.[key] as VisualAsset | undefined
      if (!asset?.preview_url) return null
      return { ...asset, label }
    })
    .filter(Boolean) as Array<VisualAsset & { label: string }>

  return (
    <div className="space-y-6">
      {assets.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {assets.map((asset, i) => (
            <Card key={i} className="bg-card/70 backdrop-blur-md border-border/50 overflow-hidden group">
              <div className="relative aspect-video bg-muted/50 overflow-hidden">
                <img src={asset.preview_url} alt={asset.description ?? asset.label} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                  <Button variant="secondary" size="sm" className="gap-1.5" asChild>
                    <a href={asset.preview_url} target="_blank" rel="noopener noreferrer">
                      <FiExternalLink className="h-3.5 w-3.5" />
                      Open
                    </a>
                  </Button>
                </div>
              </div>
              <CardContent className="p-4">
                <h4 className="text-sm font-semibold mb-1">{asset.label}</h4>
                <p className="text-xs text-muted-foreground leading-relaxed">{asset?.description ?? ''}</p>
                <p className="text-xs text-primary/70 mt-1.5">{asset?.intended_use ?? ''}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No visual assets available</p>
        </div>
      )}

      {va?.design_notes && (
        <Card className="bg-card/70 backdrop-blur-md border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Design Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {va.design_notes?.palette && (
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Color Palette</Label>
                <p className="text-sm text-foreground/80 mt-1">{va.design_notes.palette}</p>
              </div>
            )}
            {va.design_notes?.consistency && (
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Brand Consistency</Label>
                <p className="text-sm text-foreground/80 mt-1">{va.design_notes.consistency}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="h-6 w-3/4 bg-muted animate-pulse rounded-lg" />
        <div className="h-4 w-full bg-muted animate-pulse rounded-lg" />
        <div className="h-4 w-5/6 bg-muted animate-pulse rounded-lg" />
        <div className="h-4 w-2/3 bg-muted animate-pulse rounded-lg" />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="h-40 w-full bg-muted animate-pulse rounded-xl" />
        <div className="h-40 w-full bg-muted animate-pulse rounded-xl" />
      </div>
      <div className="space-y-2">
        <div className="h-4 w-full bg-muted animate-pulse rounded-lg" />
        <div className="h-4 w-3/4 bg-muted animate-pulse rounded-lg" />
        <div className="h-4 w-5/6 bg-muted animate-pulse rounded-lg" />
      </div>
    </div>
  )
}

// ======== Main Component ========
export default function Home() {
  const [view, setView] = useState<'dashboard' | 'workspace'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [campaignData, setCampaignData] = useState<CampaignData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('content')
  const [campaigns, setCampaigns] = useState<SavedCampaign[]>([])
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null)
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [progress, setProgress] = useState(0)
  const [sessionId, setSessionId] = useState<string | null>(null)

  const [formData, setFormData] = useState<CampaignFormData>({
    topic: '',
    audience: '',
    contentTypes: ['blog', 'social', 'adcopy'],
    brandGuidelines: '',
  })

  const { events, isConnected, connect, disconnect, clearEvents } = useActivityStream(sessionId)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('mcc_campaigns')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          setCampaigns(parsed)
        }
      }
    } catch {
      // Ignore
    }
  }, [])

  const saveCampaigns = useCallback((updated: SavedCampaign[]) => {
    setCampaigns(updated)
    try {
      localStorage.setItem('mcc_campaigns', JSON.stringify(updated))
    } catch {
      // Ignore
    }
  }, [])

  useEffect(() => {
    if (sampleDataOn) {
      setCampaignData(SAMPLE_CAMPAIGN_DATA)
      setFormData({
        topic: 'Summer Product Launch',
        audience: 'Social Media Managers',
        contentTypes: ['blog', 'social', 'adcopy'],
        brandGuidelines: 'Professional, energetic, and innovative tone. Forward-thinking brand voice.',
      })
      setView('workspace')
    } else {
      setCampaignData(null)
      setFormData({
        topic: '',
        audience: '',
        contentTypes: ['blog', 'social', 'adcopy'],
        brandGuidelines: '',
      })
    }
  }, [sampleDataOn])

  useEffect(() => {
    if (!isLoading) {
      if (progress > 0 && progress < 100) setProgress(100)
      return
    }
    setProgress(5)
    const intervalId = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) return prev
        return prev + Math.floor(Math.random() * 8) + 2
      })
    }, 1200)
    return () => clearInterval(intervalId)
  }, [isLoading])

  const handleGenerate = async () => {
    if (!formData.topic.trim()) return

    setIsLoading(true)
    setError(null)
    setCampaignData(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    setProgress(0)
    setActiveTab('content')

    const sid = generateSessionId(MANAGER_AGENT_ID)
    setSessionId(sid)
    clearEvents()
    connect(sid)

    const contentTypesStr = formData.contentTypes
      .map(t => t === 'blog' ? 'Blog Post' : t === 'social' ? 'Social Media posts' : 'Ad Copy')
      .join(', ')

    const message = `Generate a complete marketing campaign for "${formData.topic}" targeting ${formData.audience || 'general audience'}. I need ${contentTypesStr}, SEO analysis, and promotional graphics.${formData.brandGuidelines ? ` Brand voice should be: ${formData.brandGuidelines}` : ''}`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID, { session_id: sid })

      if (result?.success) {
        const parsed = parseManagerResponse(result?.response, result?.raw_response)
        setCampaignData(parsed)

        const newCampaign: SavedCampaign = {
          id: sid,
          topic: formData.topic,
          audience: formData.audience || 'General',
          timestamp: new Date().toISOString(),
          data: parsed,
        }
        const updated = [newCampaign, ...campaigns.slice(0, 19)]
        saveCampaigns(updated)
        setSelectedCampaignId(sid)
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to generate campaign. Please try again.')
      }
    } catch (e) {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
      disconnect()
    }
  }

  const loadCampaign = (campaign: SavedCampaign) => {
    setCampaignData(campaign.data)
    setSelectedCampaignId(campaign.id)
    setFormData(prev => ({
      ...prev,
      topic: campaign.topic,
      audience: campaign.audience,
    }))
    setView('workspace')
    setActiveTab('content')
    setMobileSidebarOpen(false)
  }

  const deleteCampaign = (id: string) => {
    const updated = campaigns.filter(c => c.id !== id)
    saveCampaigns(updated)
    if (selectedCampaignId === id) {
      setCampaignData(null)
      setSelectedCampaignId(null)
    }
  }

  const totalCampaigns = campaigns.length
  const totalContentPieces = campaigns.reduce((sum, c) => {
    let count = 0
    if (c?.data?.content_deliverables?.blog_post) count++
    const sp = c?.data?.content_deliverables?.social_media_posts
    if (Array.isArray(sp)) count += sp.length
    if (c?.data?.content_deliverables?.ad_copy) count++
    return sum + count
  }, 0)
  const totalGraphics = campaigns.reduce((sum, c) => {
    const va = c?.data?.visual_assets
    let count = 0
    if (va?.blog_header?.preview_url) count++
    if (va?.instagram_post?.preview_url) count++
    if (va?.linkedin_banner?.preview_url) count++
    if (va?.twitter_post?.preview_url) count++
    return sum + count
  }, 0)

  const contentTypeOptions = [
    { id: 'blog', label: 'Blog Post' },
    { id: 'social', label: 'Social Media' },
    { id: 'adcopy', label: 'Ad Copy' },
  ]

  const audienceOptions = [
    'Marketing Managers',
    'Social Media Managers',
    'Content Creators',
    'Small Business Owners',
    'E-commerce Managers',
    'Startup Founders',
  ]

  const toggleContentType = (id: string) => {
    setFormData(prev => ({
      ...prev,
      contentTypes: prev.contentTypes.includes(id)
        ? prev.contentTypes.filter(t => t !== id)
        : [...prev.contentTypes, id]
    }))
  }

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso)
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return ''
    }
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-5 flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/25">
          <LayersIcon className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-sm font-semibold tracking-tight text-foreground">Marketing</h1>
          <p className="text-xs text-muted-foreground -mt-0.5">Command Center</p>
        </div>
      </div>

      <Separator className="mx-4 w-auto" />

      <div className="px-3 py-4 space-y-1">
        <button onClick={() => { setView('dashboard'); setMobileSidebarOpen(false) }} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'dashboard' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
          <BarChartIcon className="h-4 w-4" />
          Dashboard
        </button>
        <button onClick={() => { setView('workspace'); setCampaignData(null); setSelectedCampaignId(null); setFormData({ topic: '', audience: '', contentTypes: ['blog', 'social', 'adcopy'], brandGuidelines: '' }); setMobileSidebarOpen(false) }} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'workspace' && !selectedCampaignId ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
          <FiPlus className="h-4 w-4" />
          New Campaign
        </button>
      </div>

      <Separator className="mx-4 w-auto" />

      <div className="px-3 py-3 flex-1 overflow-hidden flex flex-col">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-3 mb-2">Campaign History</p>
        <ScrollArea className="flex-1">
          <div className="space-y-1 pr-2">
            {campaigns.length === 0 && (
              <p className="text-xs text-muted-foreground/60 px-3 py-4 text-center">No campaigns yet</p>
            )}
            {campaigns.map((c) => (
              <div key={c.id} className={`group flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${selectedCampaignId === c.id ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`} onClick={() => loadCampaign(c)}>
                <FiFileText className="h-3.5 w-3.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{c.topic}</p>
                  <p className="text-xs text-muted-foreground/60">{formatDate(c.timestamp)}</p>
                </div>
                <button onClick={(e) => { e.stopPropagation(); deleteCampaign(c.id) }} className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <FiX className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      <div className="px-3 pb-4">
        <AgentStatusPanel activeAgentId={activeAgentId} isLoading={isLoading} />
      </div>
    </div>
  )

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
      <div className="fixed inset-0 -z-10" style={{ background: 'linear-gradient(135deg, hsl(30 50% 97%) 0%, hsl(20 45% 95%) 35%, hsl(40 40% 96%) 70%, hsl(15 35% 97%) 100%)' }} />

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileSidebarOpen(false)} />
          <div className="fixed inset-y-0 left-0 w-72 bg-card/95 backdrop-blur-xl border-r border-border/50 shadow-2xl z-50">
            <div className="absolute top-4 right-3">
              <Button variant="ghost" size="sm" onClick={() => setMobileSidebarOpen(false)}>
                <FiX className="h-4 w-4" />
              </Button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex h-screen overflow-hidden">
        <aside className={`hidden lg:flex flex-col bg-card/60 backdrop-blur-xl border-r border-border/50 transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-0 overflow-hidden'}`}>
          {sidebarContent}
        </aside>

        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="h-14 shrink-0 border-b border-border/50 bg-card/40 backdrop-blur-md flex items-center px-4 gap-3">
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setMobileSidebarOpen(true)}>
              <FiMenu className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="sm" className="hidden lg:flex" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <FiMenu className="h-4 w-4" />
            </Button>
            <div className="flex-1">
              <h2 className="text-sm font-semibold">{view === 'dashboard' ? 'Dashboard' : 'Campaign Workspace'}</h2>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
              <Switch id="sample-toggle" checked={sampleDataOn} onCheckedChange={setSampleDataOn} />
            </div>
          </header>

          <ScrollArea className="flex-1">
            <div className="p-4 md:p-6 lg:p-8 max-w-6xl mx-auto w-full">
              {view === 'dashboard' ? (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight">Marketing Command Center</h1>
                    <p className="text-sm text-muted-foreground mt-1">Create comprehensive marketing campaigns powered by AI agents. Generate blog content, social media posts, SEO analysis, and visual assets in one workflow.</p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <Card className="bg-card/70 backdrop-blur-md border-border/50">
                      <CardContent className="pt-5 pb-4 px-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total Campaigns</p>
                            <p className="text-3xl font-bold mt-1">{totalCampaigns}</p>
                          </div>
                          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                            <TargetIcon className="h-5 w-5 text-primary" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/70 backdrop-blur-md border-border/50">
                      <CardContent className="pt-5 pb-4 px-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Content Pieces</p>
                            <p className="text-3xl font-bold mt-1">{totalContentPieces}</p>
                          </div>
                          <div className="h-10 w-10 rounded-xl bg-accent/10 flex items-center justify-center">
                            <EditIcon className="h-5 w-5 text-accent" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-card/70 backdrop-blur-md border-border/50">
                      <CardContent className="pt-5 pb-4 px-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Graphics Created</p>
                            <p className="text-3xl font-bold mt-1">{totalGraphics}</p>
                          </div>
                          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                            <ImageIcon className="h-5 w-5 text-emerald-600" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="bg-gradient-to-br from-primary/5 via-card/80 to-accent/5 backdrop-blur-md border-border/50">
                    <CardContent className="py-8 flex flex-col items-center text-center">
                      <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                        <FiPlus className="h-7 w-7 text-primary" />
                      </div>
                      <h3 className="text-lg font-semibold mb-1">Create a New Campaign</h3>
                      <p className="text-sm text-muted-foreground mb-5 max-w-md">Provide a topic and audience, and our AI agents will generate a full marketing campaign including content, SEO strategy, and visual assets.</p>
                      <Button size="lg" onClick={() => { setView('workspace'); setCampaignData(null); setSelectedCampaignId(null); setFormData({ topic: '', audience: '', contentTypes: ['blog', 'social', 'adcopy'], brandGuidelines: '' }) }} className="gap-2 shadow-lg shadow-primary/20">
                        <FiPlus className="h-4 w-4" />
                        New Campaign
                      </Button>
                    </CardContent>
                  </Card>

                  {campaigns.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <ClockIcon className="h-4 w-4 text-muted-foreground" />
                        Recent Campaigns
                      </h3>
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {campaigns.slice(0, 6).map((c) => (
                          <Card key={c.id} className="bg-card/70 backdrop-blur-md border-border/50 hover:shadow-lg hover:border-primary/30 transition-all duration-200 cursor-pointer group" onClick={() => loadCampaign(c)}>
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{c.topic}</h4>
                                  <p className="text-xs text-muted-foreground mt-0.5">{c.audience}</p>
                                </div>
                                <Badge variant="secondary" className="text-xs shrink-0">{formatDate(c.timestamp)}</Badge>
                              </div>
                              <div className="flex items-center gap-3 mt-3">
                                {c?.data?.content_deliverables && (
                                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <FiFileText className="h-3 w-3" /> Content
                                  </span>
                                )}
                                {c?.data?.seo_analysis && (
                                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <BarChartIcon className="h-3 w-3" /> SEO
                                  </span>
                                )}
                                {c?.data?.visual_assets && (
                                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <ImageIcon className="h-3 w-3" /> Graphics
                                  </span>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  <button onClick={() => setView('dashboard')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                    <FiArrowLeft className="h-4 w-4" />
                    Back to Dashboard
                  </button>

                  <Card className="bg-card/70 backdrop-blur-md border-border/50">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg font-semibold flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <TargetIcon className="h-4 w-4 text-primary" />
                        </div>
                        Campaign Brief
                      </CardTitle>
                      <CardDescription>Define your campaign parameters and let AI generate everything for you.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="grid gap-5 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="topic" className="text-sm font-medium">Campaign Topic</Label>
                          <Input id="topic" placeholder="Enter your campaign topic..." value={formData.topic} onChange={(e) => setFormData(prev => ({ ...prev, topic: e.target.value }))} className="bg-background/60" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="audience" className="text-sm font-medium">Target Audience</Label>
                          <Select value={formData.audience} onValueChange={(val) => setFormData(prev => ({ ...prev, audience: val }))}>
                            <SelectTrigger className="bg-background/60">
                              <SelectValue placeholder="Select target audience" />
                            </SelectTrigger>
                            <SelectContent>
                              {audienceOptions.map((opt) => (
                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Content Types</Label>
                        <div className="flex flex-wrap gap-3">
                          {contentTypeOptions.map((opt) => (
                            <label key={opt.id} className="flex items-center gap-2 cursor-pointer select-none">
                              <button type="button" onClick={() => toggleContentType(opt.id)} className={`h-4 w-4 rounded border flex items-center justify-center transition-colors ${formData.contentTypes.includes(opt.id) ? 'bg-primary border-primary' : 'border-input hover:border-primary/50'}`}>
                                {formData.contentTypes.includes(opt.id) && <FiCheck className="h-3 w-3 text-primary-foreground" />}
                              </button>
                              <span className="text-sm">{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="guidelines" className="text-sm font-medium">Brand Guidelines</Label>
                        <Textarea id="guidelines" placeholder="Describe tone, style, and brand voice..." value={formData.brandGuidelines} onChange={(e) => setFormData(prev => ({ ...prev, brandGuidelines: e.target.value }))} rows={3} className="bg-background/60 resize-none" />
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <Button onClick={handleGenerate} disabled={isLoading || !formData.topic.trim()} className="gap-2 shadow-lg shadow-primary/20">
                        {isLoading ? (
                          <>
                            <FiLoader className="h-4 w-4 animate-spin" />
                            Generating Campaign...
                          </>
                        ) : (
                          <>
                            <FiSend className="h-4 w-4" />
                            Generate Campaign
                          </>
                        )}
                      </Button>
                    </CardFooter>
                  </Card>

                  {isLoading && (
                    <div className="space-y-4">
                      <Card className="bg-card/70 backdrop-blur-md border-border/50">
                        <CardContent className="py-6">
                          <div className="flex items-center gap-3 mb-4">
                            <FiLoader className="h-5 w-5 animate-spin text-primary" />
                            <div>
                              <p className="text-sm font-medium">Generating your marketing campaign...</p>
                              <p className="text-xs text-muted-foreground">The manager agent is coordinating content, SEO, and graphics generation</p>
                            </div>
                          </div>
                          <InlineProgress value={progress} className="h-2" />
                          <p className="text-xs text-muted-foreground mt-2 text-right">{progress}%</p>
                        </CardContent>
                      </Card>
                      <ActivityPanel events={events} isConnected={isConnected} />
                      <LoadingSkeleton />
                    </div>
                  )}

                  {error && !isLoading && (
                    <Card className="bg-destructive/5 border-destructive/20">
                      <CardContent className="py-4 flex items-start gap-3">
                        <FiAlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-destructive">Generation Failed</p>
                          <p className="text-sm text-muted-foreground mt-0.5">{error}</p>
                        </div>
                        <Button variant="outline" size="sm" onClick={handleGenerate} className="gap-1.5 shrink-0">
                          <FiRefreshCw className="h-3.5 w-3.5" />
                          Retry
                        </Button>
                      </CardContent>
                    </Card>
                  )}

                  {campaignData && !isLoading && (
                    <div className="space-y-4">
                      {(campaignData?.summary || campaignData?.campaign_topic) && (
                        <Card className="bg-card/70 backdrop-blur-md border-border/50">
                          <CardContent className="py-4 px-5">
                            <div className="flex items-start gap-3">
                              <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 mt-0.5">
                                <CheckCircleIcon className="h-4 w-4 text-emerald-600" />
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold">Campaign Generated Successfully</h3>
                                {campaignData?.campaign_topic && <p className="text-xs text-primary font-medium mt-0.5">{campaignData.campaign_topic}</p>}
                                {campaignData?.summary && <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{campaignData.summary}</p>}
                                {campaignData?.coordination_notes && (
                                  <p className="text-xs text-muted-foreground mt-1 italic">{campaignData.coordination_notes}</p>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {events.length > 0 && (
                        <ActivityPanel events={events} isConnected={isConnected} />
                      )}

                      {campaignData?.raw_text && !campaignData?.content_deliverables && !campaignData?.seo_analysis && !campaignData?.visual_assets && (
                        <Card className="bg-card/70 backdrop-blur-md border-border/50">
                          <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-semibold">Agent Response</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="bg-background/60 rounded-lg p-4">
                              <pre className="text-sm text-foreground/80 whitespace-pre-wrap font-sans leading-relaxed">{campaignData.raw_text}</pre>
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {(campaignData?.content_deliverables || campaignData?.seo_analysis || campaignData?.visual_assets) && (
                        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                          <TabsList className="grid w-full grid-cols-3 bg-muted/60 backdrop-blur-sm">
                            <TabsTrigger value="content" className="gap-1.5 text-sm">
                              <FiFileText className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Content</span>
                            </TabsTrigger>
                            <TabsTrigger value="seo" className="gap-1.5 text-sm">
                              <BarChartIcon className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">SEO Analysis</span>
                            </TabsTrigger>
                            <TabsTrigger value="graphics" className="gap-1.5 text-sm">
                              <ImageIcon className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Graphics</span>
                            </TabsTrigger>
                          </TabsList>
                          <TabsContent value="content" className="mt-4">
                            <ContentTab data={campaignData} />
                          </TabsContent>
                          <TabsContent value="seo" className="mt-4">
                            <SEOTab data={campaignData} />
                          </TabsContent>
                          <TabsContent value="graphics" className="mt-4">
                            <GraphicsTab data={campaignData} />
                          </TabsContent>
                        </Tabs>
                      )}
                    </div>
                  )}

                  {!campaignData && !isLoading && !error && (
                    <div className="text-center py-16">
                      <div className="h-16 w-16 rounded-2xl bg-muted/60 flex items-center justify-center mx-auto mb-4">
                        <LayersIcon className="h-8 w-8 text-muted-foreground/50" />
                      </div>
                      <h3 className="text-lg font-semibold text-muted-foreground">Ready to Create</h3>
                      <p className="text-sm text-muted-foreground/70 mt-1 max-w-md mx-auto">Fill in the campaign brief above and click Generate to create a complete marketing campaign with content, SEO analysis, and visual assets.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        </main>
      </div>
    </div>
  )
}
