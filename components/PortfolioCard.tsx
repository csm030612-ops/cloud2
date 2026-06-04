'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { deletePortfolio, updatePortfolio, getComments, createComment, deleteComment } from '@/lib/actions'
import type { Portfolio } from '@/lib/types'

const TAG_COLORS = [
  { bg: '#ede9fe', text: '#6d28d9' },
  { bg: '#dbeafe', text: '#1d4ed8' },
  { bg: '#d1fae5', text: '#065f46' },
  { bg: '#fef3c7', text: '#92400e' },
  { bg: '#fce7f3', text: '#9d174d' },
  { bg: '#fee2e2', text: '#991b1b' },
]

function tagColor(tag: string) {
  let h = 0
  for (const c of tag) h = (h * 31 + c.charCodeAt(0)) % TAG_COLORS.length
  return TAG_COLORS[h]
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins  = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days  = Math.floor(diff / 86400000)
  if (mins < 1)   return '방금 전'
  if (mins < 60)  return `${mins}분 전`
  if (hours < 24) return `${hours}시간 전`
  return `${days}일 전`
}

// 닉네임 → 아바타 색 (항상 같은 색이 나오도록)
const AVATAR_COLORS = [
  { bg: 'linear-gradient(135deg,#7c3aed,#a78bfa)', text: '#fff' },
  { bg: 'linear-gradient(135deg,#0ea5e9,#38bdf8)', text: '#fff' },
  { bg: 'linear-gradient(135deg,#10b981,#34d399)', text: '#fff' },
  { bg: 'linear-gradient(135deg,#f59e0b,#fbbf24)', text: '#fff' },
  { bg: 'linear-gradient(135deg,#ef4444,#f87171)', text: '#fff' },
  { bg: 'linear-gradient(135deg,#ec4899,#f472b6)', text: '#fff' },
]

function avatarColor(nickname: string) {
  let h = 0
  for (const c of nickname) h = (h * 31 + c.charCodeAt(0)) % AVATAR_COLORS.length
  return AVATAR_COLORS[h]
}

export default function PortfolioCard({
  portfolio,
  currentUserId,
}: {
  portfolio: Portfolio
  currentUserId?: string
}) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  const [confirm,  setConfirm]  = useState(false)
  
  // 수정 기능을 제어하기 위한 상태값 정의
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(portfolio.title)
  const [editDesc, setEditDesc] = useState(portfolio.description)
  
  // 끊어치기 태그를 리스트 형태로 동적 보관하는 배열 상태
  const [editTagsList, setEditTagsList] = useState<string[]>(portfolio.tech_stack)
  const [tagInput, setTagInput] = useState('')
  const [updating, setUpdating] = useState(false)

  // ── [댓글 기능 구현을 위한 상태정의] ───────────────────
  const [comments, setComments] = useState<any[]>([])
  const [commentInput, setCommentInput] = useState('')
  const [submittingComment, setSubmittingComment] = useState(false)

  const isOwner = currentUserId === portfolio.user_id
  const av = avatarColor(portfolio.nickname)

  // 컴포넌트 로드 시 혹은 데이터 변경 시 해당 카드의 댓글을 가져옵니다.
  useEffect(() => {
    loadComments()
  }, [portfolio.id])

  async function loadComments() {
    const res = await getComments(portfolio.id)
    if (res.data) setComments(res.data)
  }

  // 댓글 등록 핸들러
  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!currentUserId) { alert('로그인이 필요합니다.'); return }
    if (!commentInput.trim()) return

    setSubmittingComment(true)
    const res = await createComment(portfolio.id, commentInput)
    if (res?.error) {
      alert(res.error)
    } else {
      setCommentInput('')
      await loadComments() // 실시간 목록 갱신
      router.refresh()
    }
    setSubmittingComment(false)
  }

  // 댓글 삭제 핸들러
  async function handleCommentDelete(commentId: string) {
    if (!window.confirm('댓글을 정말 삭제하시겠습니까?')) return
    const res = await deleteComment(commentId)
    if (res?.error) {
      alert(res.error)
    } else {
      await loadComments() // 실시간 목록 갱신
      router.refresh()
    }
  }

  async function handleDelete() {
    if (!confirm) { setConfirm(true); return }
    setDeleting(true)
    await deletePortfolio(portfolio.id)
    setDeleting(false)
  }

  // 엔터나 쉼표가 눌렸을 때 글자를 잘라 뱃지로 등록하고 색을 입히는 트리거
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault() // 엔터로 인한 폼 강제 제출 및 오작동 현상 차단
      
      const trimmed = tagInput.trim().replace(/,$/, '') // 문자열 끝 쉼표 처리
      if (trimmed) {
        setEditTagsList(prev => {
          if (!prev.includes(trimmed)) {
            return [...prev, trimmed]
          }
          return prev
        })
      }
      setTagInput('') // 확실하게 안전해진 상태에서 입력창 비우기
    } else if (e.key === 'Backspace' && !tagInput && editTagsList.length > 0) {
      // 글자가 없는 상태에서 백스페이스를 누르면 마지막 태그 제거
      setEditTagsList(editTagsList.slice(0, -1))
    }
  }

  // 등록된 태그 뱃지를 마우스로 클릭하면 즉시 삭제하는 함수
  const removeTag = (tagToRemove: string) => {
    setEditTagsList(editTagsList.filter(t => t !== tagToRemove))
  }

  // 수정 모드로 진입할 때 상태 데이터를 확실하게 밀어 넣어주는 핸들러
  const startEditing = () => {
    setEditTitle(portfolio.title)
    setEditDesc(portfolio.description)
    setEditTagsList([...portfolio.tech_stack]) // 원본 데이터 스냅샷 동기화로 유실 차단
    setTagInput('')
    setIsEditing(true)
  }

  // 수정 내용을 제출하는 로직 핸들러
  async function handleUpdate() {
    if (!editTitle.trim() || !editDesc.trim()) {
      alert('제목과 내용을 입력해주세요.')
      return
    }
    setUpdating(true)

    // 입력 도중 엔터나 쉼표를 안 누르고 바로 저장 버튼을 눌렀을 때, 입력창에 남아있던 단어까지 확실히 추출
    let finalTags = [...editTagsList]
    const remaining = tagInput.trim().replace(/,$/, '')
    if (remaining && !finalTags.includes(remaining)) {
      finalTags.push(remaining)
    }

    try {
      const res = await updatePortfolio(portfolio.id, editTitle, editDesc, finalTags)
      
      if (res && typeof res === 'object' && 'error' in res && res.error) {
        alert(`[서버 거부 에러]: ${res.error}`)
        setUpdating(false)
        return
      }
      
      // Next.js 서버 캐시 갱신을 인지시키고 UI 상태를 즉시 매칭시킵니다.
      portfolio.title = editTitle
      portfolio.description = editDesc
      portfolio.tech_stack = finalTags

      router.refresh()
      setIsEditing(false)
      setUpdating(false)
    } catch (err: any) {
      alert(`[네트워크 에러 발생]: ${err?.message || err}`)
      setUpdating(false)
    }
  }

  return (
    <div
      style={{
        background: 'var(--surface)', borderRadius: 18,
        border: '1px solid var(--border)', boxShadow: 'var(--shadow)',
        overflow: 'hidden', transition: 'transform 0.2s, box-shadow 0.2s',
        display: 'flex', flexDirection: 'column',
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-4px)'
        ;(e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-md)'
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)'
        ;(e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow)'
      }}
    >
      {/* Card header */}
      <div style={{
        background: 'linear-gradient(135deg, var(--primary-light), #f5f3ff)',
        padding: '22px 22px 18px',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
          {/* Emoji icon */}
          <div style={{
            width: 50, height: 50, borderRadius: 14, background: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', flexShrink: 0,
          }}>
            {portfolio.thumbnail_emoji}
          </div>

          <div style={{ flex: 1 }}>
            {isEditing ? (
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                style={{
                  fontSize: 16, fontWeight: 700, color: 'var(--text)',
                  width: '100%', padding: '4px 8px', borderRadius: 6,
                  border: '1px solid var(--border)', marginBottom: 6
                }}
              />
            ) : (
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: '0 0 6px', lineHeight: 1.3 }}>
                {portfolio.title}
              </h3>
            )}

            {/* 작성자 닉네임 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{
                width: 20, height: 20, borderRadius: '50%',
                background: av.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 700, color: av.text, flexShrink: 0,
              }}>
                {portfolio.nickname[0].toUpperCase()}
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>
                {portfolio.nickname}
              </span>
              <span style={{ color: 'var(--border)', fontSize: 12 }}>·</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {timeAgo(portfolio.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* 제어 버튼 세션 (본인만) */}
        {isOwner && (
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              onClick={isEditing ? handleUpdate : startEditing}
              disabled={updating}
              title={isEditing ? '저장' : '수정'}
              style={{
                background: 'rgba(255,255,255,0.8)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
                borderRadius: 8, width: 32, height: 32,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: updating ? 'not-allowed' : 'pointer',
                fontSize: 14, fontFamily: 'inherit',
              }}
            >
              {updating ? '⏳' : isEditing ? '💾' : '✏️'}
            </button>

            <button
              onClick={handleDelete}
              disabled={deleting}
              title={confirm ? '한번 더 클릭하면 삭제돼요' : '삭제'}
              style={{
                background: confirm ? '#fef2f2' : 'rgba(255,255,255,0.8)',
                border: confirm ? '1px solid #fecaca' : '1px solid var(--border)',
                color: confirm ? 'var(--danger)' : 'var(--text-muted)',
                borderRadius: 8, width: 32, height: 32,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: deleting ? 'not-allowed' : 'pointer',
                fontSize: 15, flexShrink: 0, fontFamily: 'inherit',
              }}
              onMouseLeave={() => setTimeout(() => setConfirm(false), 2000)}
            >
              {deleting ? '⏳' : confirm ? '‼️' : '🗑'}
            </button>
          </div>
        )}
      </div>

      {/* Description */}
      <div style={{ padding: '16px 22px', flex: 1 }}>
        {isEditing ? (
          <textarea
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            style={{
              width: '100%', minHeight: '90px', padding: '8px',
              borderRadius: 6, border: '1px solid var(--border)',
              fontSize: 14, color: 'var(--text)', fontFamily: 'inherit',
              lineHeight: 1.6, resize: 'vertical', marginBottom: 14
            }}
          />
        ) : (
          <p style={{
            fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.7, margin: '0 0 14px',
            display: '-webkit-box', WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {portfolio.description}
          </p>
        )}

        {/* Tech stack */}
        {isEditing ? (
          <div style={{ marginTop: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              태그 (엔터나 쉼표로 등록, 클릭 시 삭제)
            </label>
            
            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: 6, padding: '6px 10px',
              borderRadius: 8, border: '1px solid var(--border)', background: 'white',
              alignItems: 'center'
            }}>
              {editTagsList.map(tech => {
                const c = tagColor(tech)
                return (
                  <span 
                    key={tech} 
                    onClick={() => removeTag(tech)}
                    style={{
                      background: c.bg, color: c.text,
                      fontSize: 11, fontWeight: 600,
                      padding: '2px 8px', borderRadius: 20,
                      fontFamily: 'Fira Code, monospace', cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', gap: 4
                    }}
                    title="클릭하면 삭제됩니다"
                  >
                    {tech} <span style={{ opacity: 0.6, fontSize: 10 }}>×</span>
                  </span>
                )
              })}
              
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder={editTagsList.length === 0 ? "Next.js, React" : ""}
                style={{
                  border: 'none', outline: 'none', fontSize: 13,
                  color: 'var(--text)', fontFamily: 'inherit', flex: 1,
                  minWidth: 120, padding: '2px 0'
                }}
              />
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {portfolio.tech_stack.map(tech => {
              const c = tagColor(tech)
              return (
                <span key={tech} style={{
                  background: c.bg, color: c.text,
                  fontSize: 11, fontWeight: 600,
                  padding: '3px 10px', borderRadius: 20,
                  fontFamily: 'Fira Code, monospace', letterSpacing: '0.02em',
                }}>
                  {tech}
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* Links */}
      {(portfolio.project_url || portfolio.github_url) && (
        <div style={{ padding: '12px 22px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}>
          {portfolio.project_url && (
            <a href={portfolio.project_url} target="_blank" rel="noopener noreferrer" style={{
              textDecoration: 'none', fontSize: 13, fontWeight: 600,
              color: 'var(--primary)', background: 'var(--primary-light)',
              padding: '6px 14px', borderRadius: 8,
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              🔗 사이트 보기
            </a>
          )}
          {portfolio.github_url && (
            <a href={portfolio.github_url} target="_blank" rel="noopener noreferrer" style={{
              textDecoration: 'none', fontSize: 13, fontWeight: 600,
              color: 'var(--text-muted)', background: 'var(--surface2)',
              padding: '6px 14px', borderRadius: 8,
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              🐙 GitHub
            </a>
          )}
        </div>
      )}

      {/* ── [귀찮은 댓글 레이아웃 및 기능 영역 추가] ────────────────────────────────── */}
      <div style={{
        borderTop: '1px solid var(--border)', background: '#fafafa', padding: '16px 22px'
      }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>
          💬 댓글 ({comments.length})
        </h4>

        {/* 댓글 목록 */}
        {comments.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            {comments.map((comment) => {
              const cav = avatarColor(comment.nickname)
              const isCommentOwner = currentUserId === comment.user_id
              return (
                <div key={comment.id} style={{
                  display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8
                }}>
                  <div style={{ display: 'flex', gap: 8, flex: 1 }}>
                    <div style={{
                      width: 18, height: 18, borderRadius: '50%', background: cav.bg,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 9, fontWeight: 700, color: cav.text, marginTop: 2, flexShrink: 0
                    }}>
                      {comment.nickname[0].toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>
                          {comment.nickname}
                        </span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                          {timeAgo(comment.created_at)}
                        </span>
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                        {comment.content}
                      </p>
                    </div>
                  </div>

                  {/* 댓글 작성자 본인에게만 보여지는 앙증맞은 삭제 버튼 */}
                  {isCommentOwner && (
                    <button
                      onClick={() => handleCommentDelete(comment.id)}
                      style={{
                        background: 'none', border: 'none', color: '#ef4444', fontSize: 11,
                        cursor: 'pointer', padding: '0 4px', opacity: 0.6
                      }}
                      title="댓글 삭제"
                    >
                      삭제
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 0 14px', fontStyle: 'italic' }}>
            첫 번째 댓글을 남겨보세요!
          </p>
        )}

        {/* 댓글 입력창 폼 */}
        {currentUserId ? (
          <form onSubmit={handleCommentSubmit} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="따뜻한 응원의 댓글을 남겨주세요..."
              disabled={submittingComment}
              style={{
                flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)',
                fontSize: 13, outline: 'none', background: 'white', fontFamily: 'inherit'
              }}
            />
            <button
              type="submit"
              disabled={submittingComment || !commentInput.trim()}
              style={{
                background: 'var(--primary)', color: 'white', border: 'none',
                borderRadius: 8, padding: '0 14px', fontSize: 13, fontWeight: 600,
                cursor: (submittingComment || !commentInput.trim()) ? 'not-allowed' : 'pointer',
                opacity: !commentInput.trim() ? 0.5 : 1, fontFamily: 'inherit'
              }}
            >
              {submittingComment ? '⏳' : '등록'}
            </button>
          </form>
        ) : (
          <div style={{
            background: 'white', border: '1px solid var(--border)', borderRadius: 8,
            padding: '8px 12px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'center'
          }}>
            🔒 댓글을 작성하려면 로그인이 필요합니다.
          </div>
        )}
      </div>
    </div>
  )
}