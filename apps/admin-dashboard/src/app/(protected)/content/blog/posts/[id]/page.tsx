"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BlogPostsManager } from "../../../../../../components/admin/blog-posts-manager";
import { AdminContentSkeleton } from "../../../../../../components/shell/admin-content-skeleton";
import { useAuth } from "../../../../../../lib/auth-context";

// Older bookmarks identify a post record. The page editor expects its linked page ID.
export default function FormerBlogPostRoute() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { api } = useAuth();
  const [unlinked, setUnlinked] = useState(false);

  useEffect(() => {
    let current = true;
    void api
      .blogPosts()
      .then((posts) => {
        if (!current) return;
        const post = posts.find((candidate) => candidate.id === id);
        // Keep an unlinked record editable until it has a page of its own.
        if (post?.pageId) router.replace(`/blogs/${post.pageId}`);
        else if (post) setUnlinked(true);
        else router.replace("/blogs");
      })
      .catch(() => {
        if (current) router.replace("/blogs");
      });
    return () => {
      current = false;
    };
  }, [api, id, router]);

  return unlinked ? (
    <BlogPostsManager initialId={id} />
  ) : (
    <AdminContentSkeleton variant="page-editor" />
  );
}
