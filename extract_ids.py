import json
import os
import sys

def extract_ids_from_json(json_input):
    """
    Extracts IDs from a list of product objects.
    Handles both {"_id": {"$oid": "..."}} and {"id": "..."} formats.
    """
    try:
        # Check if input is a file path
        if isinstance(json_input, str) and os.path.exists(json_input):
            with open(json_input, 'r', encoding='utf-8') as f:
                data = json.load(f)
        elif isinstance(json_input, str):
            # Try to parse as raw JSON string
            data = json.loads(json_input)
        else:
            # Assume it's already a list/dict (passed from another function)
            data = json_input
            
        ids = []
        if isinstance(data, list):
            for item in data:
                # 1. Handle MongoDB $oid format: {"_id": {"$oid": "..."}}
                _id_obj = item.get('_id')
                if isinstance(_id_obj, dict) and '$oid' in _id_obj:
                    ids.append(_id_obj['$oid'])
                # 2. Handle plain "id" field: {"id": "..."}
                elif 'id' in item:
                    ids.append(item['id'])
                # 3. Handle plain "_id" if it's a string: {"_id": "..."}
                elif isinstance(_id_obj, str):
                    ids.append(_id_obj)
        
        return ids
    except Exception as e:
        print(f"Error processing JSON: {e}")
        return []

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python extract_ids.py <json_file_path_or_string>")
    else:
        input_data = sys.argv[1]
        ids = extract_ids_from_json(input_data)
        print("\n".join(ids))
        print(len(ids))
