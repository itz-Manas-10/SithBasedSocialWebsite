import React, { useState, useEffect } from 'react';
import { Rocket, Plus, Loader2 } from 'lucide-react';
import { postsAPI } from '../../lib/api';
import { socket } from '../../lib/socket';
import { toast } from 'react-hot-toast';
import CreatePost from './CreatePost';
import PostCard from './PostCard';

interface Post {
  _id: string;
  author: {
    _id: string;
    username: string;
    email: string;
    avatar?: string;
  };
  title: string;
  content: string;
  imageUrl?: string;
  likes: Array<{
    user: string;
    createdAt: string;
  }>;
  comments: Array<{
    _id: string;
    user: {
      _id: string;
      username: string;
      avatar?: string;
    };
    content: string;
    createdAt: string;
  }>;
  shares: Array<{
    user: string;
    sharedTo: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

const CommunityFeed: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    loadPosts();

    // Socket listeners for real-time updates
    socket.on('post_created', (newPost: Post) => {
      setPosts(prev => [newPost, ...prev]);
    });

    socket.on('post_updated', (updatedPost: Post) => {
      setPosts(prev => prev.map(post => 
        post._id === updatedPost._id ? updatedPost : post
      ));
    });

    return () => {
      socket.off('post_created');
      socket.off('post_updated');
    };
  }, []);

  const loadPosts = async (pageNum = 1) => {
    try {
      const response = await postsAPI.getAllPosts(pageNum);
      const newPosts = response.data;
      
      if (pageNum === 1) {
        setPosts(newPosts);
      } else {
        setPosts(prev => [...prev, ...newPosts]);
      }
      
      setHasMore(newPosts.length === 10); // Assuming 10 posts per page
    } catch (error) {
      console.error('Error loading posts:', error);
      toast.error('Failed to load Sith Network posts');
    } finally {
      setLoading(false);
    }
  };

  const handlePostCreated = (newPost: Post) => {
    setPosts(prev => [newPost, ...prev]);
    setShowCreatePost(false);
    
    // Emit to other users
    socket.emit('new_post', newPost);
    toast.success('Post launched to the Sith Network!');
  };

  const handleLikePost = async (postId: string) => {
    try {
      const response = await postsAPI.likePost(postId);
      
      setPosts(prev => prev.map(post => {
        if (post._id === postId) {
          const updatedPost = { ...post };
          if (response.data.isLiked) {
            updatedPost.likes = [...post.likes, { user: 'current-user', createdAt: new Date().toISOString() }];
          } else {
            updatedPost.likes = post.likes.filter(like => like.user !== 'current-user');
          }
          return updatedPost;
        }
        return post;
      }));

      socket.emit('post_liked', { postId, isLiked: response.data.isLiked });
    } catch (error) {
      console.error('Error liking post:', error);
      toast.error('Failed to like post');
    }
  };

  const handleCommentAdded = (postId: string, newComment: any) => {
    setPosts(prev => prev.map(post => {
      if (post._id === postId) {
        return {
          ...post,
          comments: [...post.comments, newComment]
        };
      }
      return post;
    }));
  };

  const loadMorePosts = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    loadPosts(nextPage);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-900">
        <Loader2 className="w-8 h-8 animate-spin text-red-600" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-900">
      {/* Header */}
      <div className="bg-gray-800 border-b border-red-900 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-red-900 rounded-lg sith-glow">
              <Rocket className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-red-400 sith-text-glow">Sith Network</h1>
              <p className="text-sm text-gray-500">Share your dark side experiences</p>
            </div>
          </div>
          
          <button
            onClick={() => setShowCreatePost(true)}
            className="lightsaber-btn flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors sith-glow"
          >
            <Plus className="w-4 h-4" />
            <span>Launch Post</span>
          </button>
        </div>
      </div>

      {/* Create Post Modal */}
      {showCreatePost && (
        <CreatePost
          onClose={() => setShowCreatePost(false)}
          onPostCreated={handlePostCreated}
        />
      )}

      {/* Posts Feed */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-2xl mx-auto p-6 space-y-6">
          {posts.length === 0 ? (
            <div className="text-center py-12">
              <Rocket className="w-16 h-16 text-red-600 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-red-400 mb-2">No posts in the network yet</h2>
              <p className="text-gray-500 mb-4">Be the first to share your Sith wisdom</p>
              <button
                onClick={() => setShowCreatePost(true)}
                className="lightsaber-btn px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors sith-glow"
              >
                Launch Your First Post
              </button>
            </div>
          ) : (
            <>
              {posts.map((post) => (
                <PostCard
                  key={post._id}
                  post={post}
                  onLike={() => handleLikePost(post._id)}
                  onCommentAdded={(comment) => handleCommentAdded(post._id, comment)}
                />
              ))}
              
              {hasMore && (
                <div className="text-center py-6">
                  <button
                    onClick={loadMorePosts}
                    className="lightsaber-btn px-6 py-3 bg-gray-700 text-red-400 rounded-lg hover:bg-gray-600 transition-colors border border-red-800"
                  >
                    Load More Posts
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommunityFeed;