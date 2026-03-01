import os
from pathlib import Path

def print_tree(directory, prefix="", is_last=True):
    """
    Recursively print the directory structure in a tree format.
    
    Args:
        directory: The directory path to print
        prefix: The prefix for indentation
        is_last: Whether this is the last item in its parent directory
    """
    try:
        items = sorted(os.listdir(directory))
    except PermissionError:
        return
    
    # Filter out common non-essential directories
    skip_dirs = {'.git', '__pycache__', '.pytest_cache', '.venv', 'venv', 'node_modules', '.DS_Store'}
    items = [item for item in items if item not in skip_dirs]
    
    for i, item in enumerate(items):
        path = os.path.join(directory, item)
        is_last_item = (i == len(items) - 1)
        
        # Print the current item
        connector = "└── " if is_last_item else "├── "
        print(f"{prefix}{connector}{item}")
        
        # If it's a directory, recurse into it
        if os.path.isdir(path):
            extension = "    " if is_last_item else "│   "
            print_tree(path, prefix + extension, is_last_item)

def main():
    root_dir = os.getcwd()
    print(f"{os.path.basename(root_dir)}/")
    print_tree(root_dir)

if __name__ == "__main__":
    main()
