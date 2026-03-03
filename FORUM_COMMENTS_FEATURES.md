# Forum & Comments Feature Documentation

## Overview
Two new features have been added to the Farovon LMS:

1. **Internal Forum** - Slack-like communication platform for users to chat in forums
2. **Lesson Comments** - Threaded discussion system for mentor-student communication about lessons

---

## Backend Changes

### Models Added

#### Forum System
- `Forum` - Main forum entity with name, description, creator, creation timestamp
- `ForumMember` - Tracks which users are members of which forums
- `ForumMessage` - Messages posted in forums with user, content, and timestamps

#### Comments System
- `LessonComment` - Comments on lessons with support for nested replies and timestamps

### New API Endpoints

#### Forum Endpoints (`/forums`)
- `GET /forums` - Get all forums user is member of
- `POST /forums` - Create a new forum
- `GET /forums/{forum_id}` - Get specific forum details
- `POST /forums/{forum_id}/join` - Join a forum
- `GET /forums/{forum_id}/messages` - Get all messages in a forum
- `POST /forums/{forum_id}/messages` - Post a message to forum
- `DELETE /forums/{forum_id}/messages/{message_id}` - Delete a message

#### Comments Endpoints (`/lessons`)
- `GET /lessons/{lesson_id}/comments` - Get all comments for a lesson
- `POST /lessons/{lesson_id}/comments` - Post a comment (with optional parent_id for replies)
- `DELETE /lessons/{lesson_id}/comments/{comment_id}` - Delete a comment

### Permission Rules

**Forum:**
- Any authenticated user can create forums
- Users must be forum members to post or view messages
- Only message author or ADMIN can delete messages

**Comments:**
- Only enrolled students or course author can post/view comments
- Anyone can reply to comments (threaded discussion)
- Only comment author or MENTOR/ADMIN can delete comments

---

## Frontend Changes

### New Components

#### Forum Components
- **ForumList** - Displays all user's forums with create new forum form
- **ForumChat** - Real-time chat interface for forum messages
- **Forum Page** - Main page combining list and chat views

#### Comments Component
- **CommentsSection** - Displays and manages lesson comments with threading support

### New Hooks

#### useForum
Manages forum state and operations:
```typescript
const {
  forums,
  currentForum,
  messages,
  loading,
  error,
  getForums,
  getForum,
  createForum,
  joinForum,
  postMessage,
  getMessages,
  deleteMessage,
} = useForum();
```

#### useComments
Manages lesson comment state and operations:
```typescript
const {
  comments,
  loading,
  error,
  getComments,
  postComment,
  deleteComment,
} = useComments();
```

### New Page
- **Forum Page** (`/forum`) - Accessible from sidebar, shows forum list and chat

### Integration
- **CommentsSection** integrated into CoursePlayer for lesson-specific discussions
- Auto-polls for new messages every 2 seconds in forums

### Navigation
- Forum link added to sidebar for all user roles (ADMIN, MENTOR, EMPLOYEE, INTERN)

---

## Usage

### Creating and Using Forums
1. Navigate to **Forum** from sidebar
2. Click "+ New Forum" to create a new forum
3. Fill in Forum Name and optional Description
4. Post messages in the forum chat
5. Messages are displayed in reverse chronological order (newest first)

### Commenting on Lessons
1. Open a lesson in Course Player
2. Scroll down to "Comments & Discussion" section
3. Write your comment and click "Post Comment"
4. Reply to any comment by clicking "Reply"
5. Nested replies are indented and color-coded by depth

---

## Database Schema

### Forum Tables
```
forums
├── id (INT, PK)
├── name (VARCHAR)
├── description (VARCHAR, nullable)
├── created_at (DATETIME)
├── creator_id (VARCHAR, FK users)
└── relationships:
    ├── creator (User)
    ├── members (ForumMember[])
    └── messages (ForumMessage[])

forum_members
├── forum_id (INT, FK forums)
├── user_id (VARCHAR, FK users)
├── joined_at (DATETIME)
└── relationships:
    ├── forum (Forum)
    └── user (User)

forum_messages
├── id (INT, PK)
├── forum_id (INT, FK forums)
├── user_id (VARCHAR, FK users)
├── content (TEXT)
├── created_at (DATETIME)
├── updated_at (DATETIME)
└── relationships:
    ├── forum (Forum)
    └── user (User)
```

### Comment Tables
```
lesson_comments
├── id (INT, PK)
├── lesson_id (INT, FK lessons)
├── user_id (VARCHAR, FK users)
├── content (TEXT)
├── parent_id (INT, FK lesson_comments, nullable)
├── created_at (DATETIME)
├── updated_at (DATETIME)
└── relationships:
    ├── lesson (Lesson)
    ├── user (User)
    └── replies (LessonComment[])
```

---

## Future Enhancements
- Real-time WebSocket support for instant messages
- Forum categories and channels
- Message search functionality
- Comment notifications
- User mentions with @mentions
- Comment likes/reactions
- Admin forum moderation tools
