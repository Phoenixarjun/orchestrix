import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
    stages: [
        { duration: '2m', target: 10 }, // Hold steady at 10 users
    ],
};

export default function () {
    let res = http.get('http://localhost/api/products'); 
    
    check(res, {
        'status was 200 (Success)': (r) => r.status == 200,
    });
    
    sleep(1);
}