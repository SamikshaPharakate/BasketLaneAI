import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAppStore } from '@/context/AppStoreContext';
import { ArticleFormValues, articleSchema } from '@/lib/validations';
import { formatShortDate } from '@/lib/utils';
import { KnowledgeArticle } from '@/types';

export const KnowledgeBasePage: React.FC = () => {
  const { articles, createArticle, updateArticle, deleteArticle, toggleArticleStatus } = useAppStore();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<KnowledgeArticle | null>(null);
  const [previewArticle, setPreviewArticle] = useState<KnowledgeArticle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeArticle | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ArticleFormValues>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      title: '',
      category: 'Shipping & Delivery',
      summary: '',
      content: '',
      tags: '',
      status: 'Published',
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      const matchesQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q));
      const matchesCat = categoryFilter === 'ALL' || a.category === categoryFilter;
      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      return matchesQ && matchesCat && matchesStatus;
    });
  }, [articles, search, categoryFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingArticle(null);
    reset({
      title: '',
      category: 'Shipping & Delivery',
      summary: '',
      content: '',
      tags: '',
      status: 'Published',
    });
    setEditorOpen(true);
  };

  const openEditModal = (article: KnowledgeArticle) => {
    setEditingArticle(article);
    reset({
      title: article.title,
      category: article.category,
      summary: article.summary,
      content: article.content,
      tags: article.tags.join(', '),
      status: article.status,
    });
    setEditorOpen(true);
  };

  const onSubmitArticle = (values: ArticleFormValues) => {
    if (editingArticle) {
      updateArticle(editingArticle.id, values);
    } else {
      createArticle(values);
    }
    setEditorOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base"
        description="Manage store policies and troubleshooting guides retrieved by Basket Lane AI during customer chats."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Create Article
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search articles, policies, or tags..."
              className="pl-9"
            />
          </div>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>
            <option value="Shipping & Delivery">Shipping & Delivery</option>
            <option value="Refunds & Billing">Refunds & Billing</option>
            <option value="Returns & Cancellations">Returns & Cancellations</option>
            <option value="Account & Security">Account & Security</option>
            <option value="Product & Warranty">Product & Warranty</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No knowledge base articles found"
          description="Create a new article or clear your search/category filters."
          actionLabel="Create Article"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((article) => (
            <Card key={article.id} className="flex flex-col justify-between transition-shadow hover:shadow-card">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="secondary">{article.category}</Badge>
                  <button
                    type="button"
                    onClick={() => toggleArticleStatus(article.id)}
                    title="Click to toggle Published/Draft"
                  >
                    <StatusBadge value={article.status} />
                  </button>
                </div>
                <CardTitle className="pt-2 text-base">{article.title}</CardTitle>
                <CardDescription className="line-clamp-2">{article.summary}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {article.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>
                    {article.views} views · {article.helpfulRate}% helpful
                  </span>
                  <span>Updated {formatShortDate(article.updatedAt)}</span>
                </div>

                <div className="flex items-center justify-end gap-1.5">
                  <Button variant="ghost" size="sm" onClick={() => setPreviewArticle(article)}>
                    <Eye className="h-3.5 w-3.5" />
                    Read
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openEditModal(article)}>
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(article)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingArticle ? `Edit Article (${editingArticle.id})` : 'Create Knowledge Base Article'}
        description="Published articles become immediately searchable by the AI support agent."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmitArticle)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="kbTitle">Title</Label>
            <Input id="kbTitle" placeholder="e.g., Express Shipping Cutoffs" {...register('title')} />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="kbCat">Category</Label>
              <Select id="kbCat" {...register('category')}>
                <option value="Shipping & Delivery">Shipping & Delivery</option>
                <option value="Refunds & Billing">Refunds & Billing</option>
                <option value="Returns & Cancellations">Returns & Cancellations</option>
                <option value="Account & Security">Account & Security</option>
                <option value="Product & Warranty">Product & Warranty</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kbStatus">Status</Label>
              <Select id="kbStatus" {...register('status')}>
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="kbSummary">Summary</Label>
            <Input id="kbSummary" placeholder="Concise overview for AI retrieval..." {...register('summary')} />
            {errors.summary && <p className="text-xs text-destructive">{errors.summary.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="kbContent">Policy / Guide Content</Label>
            <Textarea
              id="kbContent"
              rows={5}
              placeholder="Write detailed instructions and policy criteria..."
              {...register('content')}
            />
            {errors.content && <p className="text-xs text-destructive">{errors.content.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="kbTags">Tags (comma separated)</Label>
            <Input id="kbTags" placeholder="shipping, express, policy" {...register('tags')} />
            {errors.tags && <p className="text-xs text-destructive">{errors.tags.message}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingArticle ? 'Save Changes' : 'Publish Article'}</Button>
          </div>
        </form>
      </Dialog>

      {/* Preview Modal */}
      <Dialog
        open={Boolean(previewArticle)}
        onClose={() => setPreviewArticle(null)}
        title={previewArticle?.title || ''}
        description={previewArticle ? `${previewArticle.id} · ${previewArticle.category}` : ''}
      >
        {previewArticle && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <StatusBadge value={previewArticle.status} />
              <span className="text-xs text-muted-foreground">Author: {previewArticle.author}</span>
            </div>
            <p className="text-xs font-medium text-muted-foreground">{previewArticle.summary}</p>
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
              {previewArticle.content}
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteArticle(deleteTarget.id)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This removes the article from the knowledge base and AI retrieval index."
        confirmLabel="Delete Article"
        destructive
      />
    </div>
  );
};
