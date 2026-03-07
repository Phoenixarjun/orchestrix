import os

SKIP_DIRS = {'.git', '__pycache__', '.pytest_cache', '.venv', 'venv', 'node_modules', '.DS_Store'}

def print_folder_tree(directory, prefix=""):
    try:
        items = sorted(os.listdir(directory))
    except PermissionError:
        return

    # Keep only directories
    dirs = [
        item for item in items
        if os.path.isdir(os.path.join(directory, item)) and item not in SKIP_DIRS
    ]

    for i, folder in enumerate(dirs):
        path = os.path.join(directory, folder)
        is_last = i == len(dirs) - 1

        connector = "└── " if is_last else "├── "
        print(prefix + connector + folder)

        extension = "    " if is_last else "│   "
        print_folder_tree(path, prefix + extension)


def main():
    root = os.getcwd()
    print(os.path.basename(root) + "/")
    print_folder_tree(root)


if __name__ == "__main__":
    main()